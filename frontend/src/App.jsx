import {
  BrowserRouter,
  Outlet,
  Route,
  Routes
} from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import OrderHistory from "./pages/OrderHistory";
import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderTracking from "./pages/OrderTracking";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Stores from "./pages/Stores";
import Wishlist from "./pages/Wishlist";
import AdminGate from "./components/admin/AdminGate";
import AdminLayout, { AdminPageUnavailable } from "./components/admin/AdminLayout";
import AdminDashboard from "./pages/AdminDashboard";
import AdminStores from "./pages/AdminStores";
import AdminUsers from "./pages/AdminUsers";
import AdminActivity from "./pages/AdminActivity";
import AdminMerchants, { AdminMerchantAssignments } from "./pages/AdminMerchants";
import AdminOrders, { AdminOrderDetail } from "./pages/AdminOrders";
import AdminProducts from "./pages/AdminProducts";
import AdminReports from "./pages/AdminReports";
import AdminSettings from "./pages/AdminSettings";
import MerchantGate from "./components/merchant/MerchantGate";
import MerchantLayout from "./components/merchant/MerchantLayout";
import MerchantOverview from "./pages/merchant/MerchantOverview";
import MerchantProducts from "./pages/merchant/MerchantProducts";
import MerchantOrders from "./pages/merchant/MerchantOrders";
import MerchantStore from "./pages/merchant/MerchantStore";

function StorefrontLayout() {
  return (
    <>
      <Navbar />
      <Outlet />
      <Footer />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin" element={<AdminGate />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="merchants" element={<AdminMerchants />} />
            <Route path="merchants/:id/assignments" element={<AdminMerchantAssignments />} />
            <Route path="stores" element={<AdminStores />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="orders/:id" element={<AdminOrderDetail />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="activity" element={<AdminActivity />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="*" element={<AdminPageUnavailable />} />
          </Route>
        </Route>

        {/* Store owner (merchant) workspace */}
        <Route path="/merchant" element={<MerchantGate />}>
          <Route element={<MerchantLayout />}>
            <Route index element={<MerchantOverview />} />
            <Route path="products" element={<MerchantProducts key="products" mode="products" />} />
            <Route path="inventory" element={<MerchantProducts key="inventory" mode="inventory" />} />
            <Route path="orders" element={<MerchantOrders />} />
            <Route path="store" element={<MerchantStore />} />
          </Route>
        </Route>

        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />

          <Route path="/products" element={<Products />} />
          <Route path="/product/:productName" element={<ProductDetails />} />
          <Route path="/product/:name" element={<ProductDetails />} />

          <Route path="/stores" element={<Stores />} />
          <Route path="/wishlist" element={<Wishlist />} />

          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />

          {/* Order History Routes */}
          <Route path="/orders" element={<OrderHistory />} />
          <Route path="/order-history" element={<OrderHistory />} />

          {/* Order Tracking Routes */}
          <Route path="/track-order" element={<OrderTracking />} />
          <Route path="/track-order/:id" element={<OrderTracking />} />
          <Route path="/order-tracking" element={<OrderTracking />} />
          <Route path="/order-tracking/:id" element={<OrderTracking />} />
          <Route path="*" element={<></>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
