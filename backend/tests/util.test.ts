import test from 'node:test';
import assert from 'node:assert/strict';
import { bigId,cents,price,integer } from '../src/lib/http';
test('BigInt IDs round trip',()=>assert.equal(bigId('18446744073709551615'),18446744073709551615n));
test('Money arithmetic exact cents',()=>assert.equal(price(cents('123.45')*3n),'370.35'));
test('Reject bad IDs',()=>assert.throws(()=>bigId('1 OR 1=1')));
test('Reject negative quantity',()=>assert.throws(()=>integer(-1,'quantity')));
