import pymysql
import getpass
import threading
import time
from concurrent.futures import ThreadPoolExecutor

password = getpass.getpass("MySQL root password: ")

def connect():
    return pymysql.connect(
        unix_socket="/var/run/mysqld/mysqld.sock",
        user="root",
        password=password,
        database="vendra_t05_demo",
        autocommit=False
    )

def reset():
    with connect() as conn:
        with conn.cursor() as cur:
            cur.execute("UPDATE stock_test SET stock_qty = 10")
        conn.commit()

def show_stock():
    with connect() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM stock_test ORDER BY id")
            print("Final stock:", cur.fetchall())

def worker(name, ids, barrier, forced, retry):
    for attempt in range(1, 4):
        with connect() as conn:
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        "SET SESSION innodb_lock_wait_timeout = 5"
                    )
                    conn.begin()

                    order = ids if attempt == 1 else sorted(ids)

                    if not forced and attempt == 1:
                        barrier.wait(timeout=10)

                    for i, pid in enumerate(order):
                        cur.execute(
                            "UPDATE stock_test "
                            "SET stock_qty = stock_qty - 1 "
                            "WHERE id = %s AND stock_qty >= 1",
                            (pid,)
                        )

                        assert cur.rowcount == 1

                        print(f"{name}: locked product {pid}",
                              flush=True)

                        if forced and attempt == 1 and i == 0:
                            barrier.wait(timeout=10)

                        time.sleep(0.3)

                conn.commit()
                print(f"{name}: COMMIT, attempt={attempt}")
                return "COMMIT"

            except pymysql.err.OperationalError as e:
                conn.rollback()
                print(f"{name}: ERROR {e.args}")

                if retry and e.args[0] in (1213, 1205) and attempt < 3:
                    print(f"{name}: RETRY with sorted lock order")
                    time.sleep(0.3 * attempt)
                    continue

                return f"ERROR {e.args[0]}"

def phase(title, orders, forced, retry):
    print("\n==========", title, "==========")
    reset()
    barrier = threading.Barrier(2)

    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = [
            pool.submit(
                worker, f"Worker {i+1}", ids,
                barrier, forced, retry
            )
            for i, ids in enumerate(orders)
        ]
        results = [job.result() for job in jobs]

    print("RESULTS:", results)
    show_stock()
    return results

a = phase(
    "BEFORE - Opposite lock order",
    [[2, 4], [4, 2]], True, False
)
assert sorted(a) == ["COMMIT", "ERROR 1213"]

b = phase(
    "AFTER - Consistent lock order",
    [[2, 4], [2, 4]], False, True
)
assert b == ["COMMIT", "COMMIT"]

c = phase(
    "RECOVERY - Deadlock with retry",
    [[2, 4], [4, 2]], True, True
)
assert c == ["COMMIT", "COMMIT"]

print("\nT05 ALL TESTS PASSED")
