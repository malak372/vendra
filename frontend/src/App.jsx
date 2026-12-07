import {
  BrowserRouter,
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

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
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
      </Routes>

      <Footer />
    </BrowserRouter>
  );
}

export default App;