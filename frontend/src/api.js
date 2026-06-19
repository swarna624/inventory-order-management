const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
    const url = `${API_BASE_URL}${path}`;
    const headers = {
        "Content-Type": "application/json",
        ...options.headers,
    };

    const config = {
        ...options,
        headers,
    };

    if (config.body && typeof config.body === "object") {
        config.body = JSON.stringify(config.body);
    }

    try {
        const response = await fetch(url, config);
        
        // Handle deletion or empty responses
        if (response.status === 204) {
            return null;
        }

        const data = await response.json();
        
        if (!response.ok) {
            const errorMsg = data.detail || `HTTP error! Status: ${response.status}`;
            throw new Error(
                typeof errorMsg === "string" 
                    ? errorMsg 
                    : Array.isArray(errorMsg) 
                        ? errorMsg.map(e => e.msg).join(", ") 
                        : JSON.stringify(errorMsg)
            );
        }
        
        return data;
    } catch (error) {
        console.error(`API Request failed for ${path}:`, error);
        throw error;
    }
}

export const api = {
    // Products
    getProducts: () => request("/products"),
    getProduct: (id) => request(`/products/${id}`),
    createProduct: (product) => request("/products", { method: "POST", body: product }),
    updateProduct: (id, product) => request(`/products/${id}`, { method: "PUT", body: product }),
    deleteProduct: (id) => request(`/products/${id}`, { method: "DELETE" }),

    // Customers
    getCustomers: () => request("/customers"),
    getCustomer: (id) => request(`/customers/${id}`),
    createCustomer: (customer) => request("/customers", { method: "POST", body: customer }),
    deleteCustomer: (id) => request(`/customers/${id}`, { method: "DELETE" }),

    // Orders
    getOrders: () => request("/orders"),
    getOrder: (id) => request(`/orders/${id}`),
    createOrder: (order) => request("/orders", { method: "POST", body: order }),
    deleteOrder: (id) => request(`/orders/${id}`, { method: "DELETE" }),

    // Dashboard
    getDashboardStats: () => request("/dashboard/stats"),
};
