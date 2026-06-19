import { useState, useEffect } from "react";
import { api } from "./api";

function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_orders: 0,
    low_stock_products: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Search filters
  const [productSearch, setProductSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [viewingOrder, setViewingOrder] = useState(null);

  // Form states
  const [productForm, setProductForm] = useState({ name: "", sku: "", price: "", quantity: "" });
  const [customerForm, setCustomerForm] = useState({ name: "", email: "", phone: "" });
  const [orderForm, setOrderForm] = useState({ customer_id: "", items: [{ product_id: "", quantity: 1 }] });

  // Load initial data
  useEffect(() => {
    refreshAllData();
  }, []);

  const refreshAllData = async () => {
    setIsLoading(true);
    try {
      const [prodData, custData, ordData, statsData] = await Promise.all([
        api.getProducts(),
        api.getCustomers(),
        api.getOrders(),
        api.getDashboardStats(),
      ]);
      setProducts(prodData || []);
      setCustomers(custData || []);
      setOrders(ordData || []);
      setStats(statsData || { total_products: 0, total_customers: 0, total_orders: 0, low_stock_products: [] });
    } catch (error) {
      showToast(error.message || "Failed to load data from backend.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (message, type = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // --- Product Actions ---
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({ name: "", sku: "", price: "", quantity: "" });
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      sku: product.sku,
      price: product.price.toString(),
      quantity: product.quantity.toString(),
    });
    setIsProductModalOpen(true);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    if (!productForm.name || !productForm.sku || !productForm.price || !productForm.quantity) {
      showToast("All fields are required.", "error");
      return;
    }
    const priceNum = parseFloat(productForm.price);
    const qtyNum = parseInt(productForm.quantity);
    if (isNaN(priceNum) || priceNum <= 0) {
      showToast("Price must be a positive number.", "error");
      return;
    }
    if (isNaN(qtyNum) || qtyNum < 0) {
      showToast("Stock quantity cannot be negative.", "error");
      return;
    }

    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, {
          name: productForm.name,
          sku: productForm.sku,
          price: priceNum,
          quantity: qtyNum,
        });
        showToast("Product updated successfully.");
      } else {
        await api.createProduct({
          name: productForm.name,
          sku: productForm.sku,
          price: priceNum,
          quantity: qtyNum,
        });
        showToast("Product created successfully.");
      }
      setIsProductModalOpen(false);
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    try {
      await api.deleteProduct(id);
      showToast("Product deleted successfully.");
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  // --- Customer Actions ---
  const handleOpenAddCustomer = () => {
    setCustomerForm({ name: "", email: "", phone: "" });
    setIsCustomerModalOpen(true);
  };

  const handleCustomerSubmit = async (e) => {
    e.preventDefault();
    if (!customerForm.name || !customerForm.email) {
      showToast("Name and email are required.", "error");
      return;
    }
    // Simple email regex validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(customerForm.email)) {
      showToast("Please enter a valid email address.", "error");
      return;
    }

    try {
      await api.createCustomer(customerForm);
      showToast("Customer registered successfully.");
      setIsCustomerModalOpen(false);
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleDeleteCustomer = async (id) => {
    if (!window.confirm("Deleting this customer will set their order references to empty. Proceed?")) return;
    try {
      await api.deleteCustomer(id);
      showToast("Customer record deleted.");
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  // --- Order Actions ---
  const handleOpenAddOrder = () => {
    if (customers.length === 0) {
      showToast("Please register at least one customer before creating an order.", "error");
      return;
    }
    if (products.length === 0) {
      showToast("Please add products to inventory before creating an order.", "error");
      return;
    }
    setOrderForm({
      customer_id: customers[0].id.toString(),
      items: [{ product_id: products[0].id.toString(), quantity: 1 }],
    });
    setIsOrderModalOpen(true);
  };

  const handleAddOrderItemRow = () => {
    setOrderForm((prev) => ({
      ...prev,
      items: [...prev.items, { product_id: products[0].id.toString(), quantity: 1 }],
    }));
  };

  const handleRemoveOrderItemRow = (index) => {
    if (orderForm.items.length === 1) return;
    setOrderForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const handleOrderItemChange = (index, field, value) => {
    setOrderForm((prev) => {
      const newItems = [...prev.items];
      newItems[index] = { ...newItems[index], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    if (!orderForm.customer_id) {
      showToast("Please select a customer.", "error");
      return;
    }

    // Validate and format items
    const formattedItems = [];
    for (const item of orderForm.items) {
      const pid = parseInt(item.product_id);
      const qty = parseInt(item.quantity);
      if (isNaN(pid) || pid <= 0) {
        showToast("Please select a valid product.", "error");
        return;
      }
      if (isNaN(qty) || qty <= 0) {
        showToast("Quantity must be greater than zero.", "error");
        return;
      }
      
      // Stock check on client side for nicer UX
      const product = products.find(p => p.id === pid);
      if (product && product.quantity < qty) {
        showToast(`Insufficient stock for ${product.name}. Available: ${product.quantity}`, "error");
        return;
      }

      formattedItems.push({ product_id: pid, quantity: qty });
    }

    try {
      await api.createOrder({
        customer_id: parseInt(orderForm.customer_id),
        items: formattedItems,
      });
      showToast("Order placed successfully! Inventory updated.");
      setIsOrderModalOpen(false);
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleDeleteOrder = async (id) => {
    if (!window.confirm("Are you sure you want to cancel/delete this order? Stocks will be restored.")) return;
    try {
      await api.deleteOrder(id);
      showToast("Order deleted. Inventory stocks restored.");
      refreshAllData();
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  // Real-time order price estimator
  const calculateEstimatedTotal = () => {
    let total = 0;
    orderForm.items.forEach((item) => {
      const p = products.find((prod) => prod.id.toString() === item.product_id);
      const q = parseInt(item.quantity) || 0;
      if (p) {
        total += parseFloat(p.price) * q;
      }
    });
    return total.toFixed(2);
  };

  // Filtered lists
  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase())
  );

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.email.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const filteredOrders = orders.filter((o) => {
    const custName = o.customer ? o.customer.name.toLowerCase() : "anonymous";
    const orderIdStr = o.id.toString();
    const matchesSearch =
      custName.includes(orderSearch.toLowerCase()) || orderIdStr.includes(orderSearch.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="app-container">
      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            {toast.type === "success" ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6 9 17l-5-5"/></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>
            )}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Sidebar navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">I</div>
          <span>InvFlow Pro</span>
        </div>
        <nav className="nav-links">
          <button
            className={`nav-link ${activeTab === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveTab("dashboard")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>
            Dashboard
          </button>
          <button
            className={`nav-link ${activeTab === "products" ? "active" : ""}`}
            onClick={() => setActiveTab("products")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
            Products
          </button>
          <button
            className={`nav-link ${activeTab === "customers" ? "active" : ""}`}
            onClick={() => setActiveTab("customers")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Customers
          </button>
          <button
            className={`nav-link ${activeTab === "orders" ? "active" : ""}`}
            onClick={() => setActiveTab("orders")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="6" cy="19" r="1"/><circle cx="17" cy="19" r="1"/><path d="M17 17H6l-1.4-9H20z"/><path d="M3 3h2l.4 2"/></svg>
            Orders
          </button>
        </nav>
      </aside>

      {/* Main content display */}
      <main className="main-content">
        {isLoading && <div className="loader"></div>}

        {/* ==========================================
            DASHBOARD TAB
           ========================================== */}
        {activeTab === "dashboard" && (
          <div>
            <div className="header-container">
              <div>
                <h1 className="page-title">Workspace Dashboard</h1>
                <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  Overview of inventory, customers, and fulfillment.
                </p>
              </div>
              <button className="btn btn-primary" onClick={refreshAllData}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                Refresh
              </button>
            </div>

            {/* Stats Cards Grid */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-header">
                  <span>Total Products</span>
                  <div className="stat-icon" style={{ color: "var(--primary)" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
                  </div>
                </div>
                <div className="stat-value">{stats.total_products}</div>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <span>Registered Customers</span>
                  <div className="stat-icon" style={{ color: "var(--secondary)" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                  </div>
                </div>
                <div className="stat-value">{stats.total_customers}</div>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <span>Total Orders</span>
                  <div className="stat-icon" style={{ color: "var(--success)" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="6" cy="19" r="1"/><circle cx="17" cy="19" r="1"/><path d="M17 17H6l-1.4-9H20z"/></svg>
                  </div>
                </div>
                <div className="stat-value">{stats.total_orders}</div>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <span>Low Stock Warning</span>
                  <div
                    className="stat-icon"
                    style={{
                      color: stats.low_stock_products.length > 0 ? "var(--warning)" : "var(--text-muted)",
                      backgroundColor: stats.low_stock_products.length > 0 ? "rgba(245,158,11,0.15)" : "",
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  </div>
                </div>
                <div className="stat-value" style={{ color: stats.low_stock_products.length > 0 ? "var(--warning)" : "" }}>
                  {stats.low_stock_products.length}
                </div>
              </div>
            </div>

            <div className="dashboard-sections">
              {/* Recent Orders List */}
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    Recent Activity
                  </h2>
                  <button className="btn btn-secondary btn-icon" onClick={() => setActiveTab("orders")} title="Manage Orders">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </button>
                </div>
                {orders.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📦</div>
                    <p>No orders placed yet. Create one to kickstart activity.</p>
                  </div>
                ) : (
                  <div className="table-container">
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Total Cost</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.id}>
                            <td>#{order.id}</td>
                            <td>{order.customer ? order.customer.name : <span style={{ color: "var(--text-muted)" }}>Deleted Customer</span>}</td>
                            <td style={{ color: "var(--secondary)", fontWeight: 600 }}>${order.total_amount}</td>
                            <td>{new Date(order.created_at).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Low Stock Alerts */}
              <div className="panel">
                <div className="panel-header">
                  <h2 className="panel-title">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: "var(--warning)" }}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/></svg>
                    Stock Alerts (&lt; 10)
                  </h2>
                </div>
                {stats.low_stock_products.length === 0 ? (
                  <div className="empty-state" style={{ borderColor: "rgba(16, 185, 129, 0.25)" }}>
                    <div className="empty-icon" style={{ opacity: 0.8, color: "var(--success)" }}>✓</div>
                    <p style={{ color: "var(--text-muted)" }}>All systems normal. Stock levels healthy.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {stats.low_stock_products.map((prod) => (
                      <div
                        key={prod.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "0.85rem 1rem",
                          backgroundColor: "rgba(245, 158, 11, 0.05)",
                          border: "1px solid rgba(245, 158, 11, 0.15)",
                          borderRadius: "8px",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{prod.name}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>SKU: {prod.sku}</div>
                        </div>
                        <span className="badge badge-warning">{prod.quantity} Left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==========================================
            PRODUCTS TAB
           ========================================== */}
        {activeTab === "products" && (
          <div>
            <div className="header-container">
              <div>
                <h1 className="page-title">Products Inventory</h1>
                <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  Manage items, catalog details, pricing, and stock levels.
                </p>
              </div>
              <button className="btn btn-primary" onClick={handleOpenAddProduct}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                Add Product
              </button>
            </div>

            <div className="panel">
              <div className="search-bar-container">
                <input
                  type="text"
                  placeholder="Search by product name or SKU..."
                  className="form-control search-input"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />
              </div>

              {filteredProducts.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📦</div>
                  <p>No products found matching your catalog.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>SKU Code</th>
                        <th>Price</th>
                        <th>Stock Level</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((prod) => (
                        <tr key={prod.id} className={prod.quantity < 10 ? "low-stock-row" : ""}>
                          <td>#{prod.id}</td>
                          <td style={{ fontWeight: 600 }}>{prod.name}</td>
                          <td><code>{prod.sku}</code></td>
                          <td style={{ color: "var(--secondary)", fontWeight: 500 }}>${prod.price}</td>
                          <td>
                            {prod.quantity === 0 ? (
                              <span className="badge badge-danger">Out of stock</span>
                            ) : prod.quantity < 10 ? (
                              <span className="badge badge-warning">{prod.quantity} Low Stock</span>
                            ) : (
                              <span className="badge badge-success">{prod.quantity} Available</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                className="btn btn-secondary btn-icon"
                                onClick={() => handleOpenEditProduct(prod)}
                                title="Edit Product"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                              </button>
                              <button
                                className="btn btn-danger btn-icon"
                                onClick={() => handleDeleteProduct(prod.id)}
                                title="Delete Product"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/></svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==========================================
            CUSTOMERS TAB
           ========================================== */}
        {activeTab === "customers" && (
          <div>
            <div className="header-container">
              <div>
                <h1 className="page-title">Customers Directory</h1>
                <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  Manage customer contact profiles and registration details.
                </p>
              </div>
              <button className="btn btn-primary" onClick={handleOpenAddCustomer}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M16 11h6"/></svg>
                Add Customer
              </button>
            </div>

            <div className="panel">
              <div className="search-bar-container">
                <input
                  type="text"
                  placeholder="Search by customer name or email..."
                  className="form-control search-input"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                />
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">👥</div>
                  <p>No customer profiles found.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Full Name</th>
                        <th>Email Address</th>
                        <th>Phone Number</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCustomers.map((cust) => (
                        <tr key={cust.id}>
                          <td>#{cust.id}</td>
                          <td style={{ fontWeight: 600 }}>{cust.name}</td>
                          <td>{cust.email}</td>
                          <td>{cust.phone ? cust.phone : <span style={{ color: "var(--text-muted)" }}>N/A</span>}</td>
                          <td>
                            <button
                              className="btn btn-danger btn-icon"
                              onClick={() => handleDeleteCustomer(cust.id)}
                              title="Delete Profile"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"/></svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==========================================
            ORDERS TAB
           ========================================== */}
        {activeTab === "orders" && (
          <div>
            <div className="header-container">
              <div>
                <h1 className="page-title">Fulfillment Orders</h1>
                <p style={{ color: "var(--text-muted)", marginTop: "0.25rem" }}>
                  Create and manage client purchase orders and transaction histories.
                </p>
              </div>
              <button className="btn btn-primary" onClick={handleOpenAddOrder}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                Create Order
              </button>
            </div>

            <div className="panel">
              <div className="search-bar-container">
                <input
                  type="text"
                  placeholder="Search by order ID or customer name..."
                  className="form-control search-input"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
              </div>

              {filteredOrders.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🛒</div>
                  <p>No orders matched your transaction records.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Total Cost</th>
                        <th>Items Count</th>
                        <th>Created Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td>#{ord.id}</td>
                          <td>{ord.customer ? ord.customer.name : <span style={{ color: "var(--text-muted)" }}>Deleted Customer</span>}</td>
                          <td style={{ color: "var(--secondary)", fontWeight: 600 }}>${ord.total_amount}</td>
                          <td>
                            <span className="badge badge-info">
                              {ord.items.reduce((sum, item) => sum + item.quantity, 0)} Items
                            </span>
                          </td>
                          <td>{new Date(ord.created_at).toLocaleString()}</td>
                          <td>
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                className="btn btn-secondary btn-icon"
                                onClick={() => setViewingOrder(ord)}
                                title="View Details"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/></svg>
                              </button>
                              <button
                                className="btn btn-danger btn-icon"
                                onClick={() => handleDeleteOrder(ord.id)}
                                title="Cancel Order"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ==========================================
          PRODUCT MODAL (ADD / EDIT)
         ========================================== */}
      {isProductModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsProductModalOpen(false)}>×</button>
            <h2 className="modal-title">{editingProduct ? "Edit Product Details" : "Add New Product"}</h2>
            <form onSubmit={handleProductSubmit}>
              <div className="form-group">
                <label className="form-label">Product Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Mechanical Keyboard"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">SKU / Catalog Code (Unique)</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. KB-MECH-100"
                  value={productForm.sku}
                  onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="form-control"
                    required
                    placeholder="29.99"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    required
                    placeholder="50"
                    value={productForm.quantity}
                    onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "1rem", marginTop: "2rem", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsProductModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProduct ? "Save Changes" : "Register Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          CUSTOMER MODAL (ADD)
         ========================================== */}
      {isCustomerModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsCustomerModalOpen(false)}>×</button>
            <h2 className="modal-title">Register Customer Profile</h2>
            <form onSubmit={handleCustomerSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  placeholder="e.g. Alice Smith"
                  value={customerForm.name}
                  onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address (Unique)</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  placeholder="e.g. alice.smith@example.com"
                  value={customerForm.email}
                  onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number (Optional)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. +1 555-0199"
                  value={customerForm.phone}
                  onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                />
              </div>

              <div style={{ display: "flex", gap: "1rem", marginTop: "2rem", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsCustomerModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Register Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          ORDER MODAL (CREATE)
         ========================================== */}
      {isOrderModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "620px" }}>
            <button className="modal-close" onClick={() => setIsOrderModalOpen(false)}>×</button>
            <h2 className="modal-title">Create Purchase Order</h2>
            <form onSubmit={handleOrderSubmit}>
              <div className="form-group">
                <label className="form-label">Customer Client</label>
                <select
                  className="form-control"
                  required
                  value={orderForm.customer_id}
                  onChange={(e) => setOrderForm({ ...orderForm, customer_id: e.target.value })}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ marginTop: "1.5rem" }}>
                <label className="form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Order Items</span>
                  <button type="button" className="btn btn-secondary" style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem" }} onClick={handleAddOrderItemRow}>
                    + Add Item
                  </button>
                </label>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", maxHeight: "250px", overflowY: "auto", paddingRight: "0.25rem", marginTop: "0.5rem" }}>
                  {orderForm.items.map((item, index) => {
                    const selectedProd = products.find(p => p.id.toString() === item.product_id);
                    return (
                      <div key={index} className="order-item-row">
                        <div className="form-group">
                          <select
                            className="form-control"
                            required
                            value={item.product_id}
                            onChange={(e) => handleOrderItemChange(index, "product_id", e.target.value)}
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} (${p.price}) [Qty: {p.quantity}]
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group qty">
                          <input
                            type="number"
                            min="1"
                            max={selectedProd ? selectedProd.quantity : undefined}
                            className="form-control"
                            required
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={(e) => handleOrderItemChange(index, "quantity", e.target.value)}
                          />
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-icon"
                          disabled={orderForm.items.length === 1}
                          onClick={() => handleRemoveOrderItemRow(index)}
                          style={{ height: "42px", display: "flex", alignItems: "center" }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Estimate Total */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "1rem",
                  backgroundColor: "rgba(99,102,241,0.05)",
                  border: "1px solid rgba(99,102,241,0.15)",
                  borderRadius: "8px",
                  marginTop: "1.5rem",
                  fontSize: "1rem",
                }}
              >
                <span style={{ fontWeight: 600 }}>Estimated Total Amount:</span>
                <span style={{ color: "var(--secondary)", fontWeight: 700, fontSize: "1.2rem" }}>
                  ${calculateEstimatedTotal()}
                </span>
              </div>

              <div style={{ display: "flex", gap: "1rem", marginTop: "2rem", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOrderModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Place Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          ORDER DETAILS MODAL (VIEW)
         ========================================== */}
      {viewingOrder && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "600px" }}>
            <button className="modal-close" onClick={() => setViewingOrder(null)}>×</button>
            <h2 className="modal-title" style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Order Details</span>
              <span style={{ color: "var(--primary)" }}>#{viewingOrder.id}</span>
            </h2>

            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "0.95rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                Customer Client
              </h3>
              {viewingOrder.customer ? (
                <div style={{ padding: "0.75rem", backgroundColor: "rgba(255,255,255,0.02)", border: "1px solid var(--border)", borderRadius: "8px" }}>
                  <div style={{ fontWeight: 600 }}>{viewingOrder.customer.name}</div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{viewingOrder.customer.email}</div>
                  {viewingOrder.customer.phone && (
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>{viewingOrder.customer.phone}</div>
                  )}
                </div>
              ) : (
                <div style={{ fontStyle: "italic", color: "var(--text-muted)" }}>Customer record deleted.</div>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: "0.95rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>
                Purchased Items
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {viewingOrder.items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.75rem 1rem",
                      backgroundColor: "rgba(255,255,255,0.01)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                        {item.product ? item.product.name : <span style={{ color: "var(--text-muted)" }}>Deleted Product</span>}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {item.quantity} x ${item.unit_price}
                      </div>
                    </div>
                    <span style={{ fontWeight: 600, color: "var(--text-main)" }}>
                      ${(parseFloat(item.unit_price) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "1rem 0",
                borderTop: "1px solid var(--border)",
                marginTop: "1.5rem",
                fontSize: "1.1rem",
                fontWeight: 700,
              }}
            >
              <span>Total Amount:</span>
              <span style={{ color: "var(--secondary)" }}>${viewingOrder.total_amount}</span>
            </div>

            <div style={{ display: "flex", marginTop: "2rem", justifyContent: "flex-end" }}>
              <button className="btn btn-secondary" onClick={() => setViewingOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
