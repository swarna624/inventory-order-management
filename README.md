# InvFlow Pro - Inventory & Order Management System

InvFlow Pro is a production-ready, fully containerized Inventory & Order Management System. It allows businesses to manage products, register customers, place orders, track inventory stock levels, and monitor business activity via a gorgeous real-time glassmorphic dashboard.

---

## Key Features

1. **Dashboard Analytics**: Real-time stats showing total products, total customers, total orders, and a dedicated warning panel highlighting low-stock items.
2. **Product Catalog Management**: Track products with name, SKU, price, and stock levels. Prevents duplicate SKU creation and invalid stock values.
3. **Customer Database**: Manage customer profiles (name, email, phone) with unique email validation.
4. **Checkout & Order Fulfillment**: Create orders with multiple products, dynamically calculating total cost and updating inventory. Implements transaction-safe stock checking to prevent double-ordering/over-ordering.
5. **Robust Database Layer**: Powered by PostgreSQL in containerized environments and fallback SQLite support for lightweight local development.
6. **Modern Dark UI**: A responsive, mobile-friendly interface crafted with pure Vanilla CSS, complete with soft glowing panels, smooth transitions, and animations.

---

## Tech Stack

- **Backend**: Python 3.11+, FastAPI (REST API, async-ready, Pydantic validation)
- **Frontend**: React 19+ (Vite, Vanilla CSS, SVG icons)
- **Database**: PostgreSQL (Production) / SQLite (Local Dev fallback)
- **Orchestration**: Docker, Docker Compose

---

## Local Development (Without Docker)

### 1. Run the Backend API
Navigate to `/backend`:
```bash
cd backend
python -m venv .venv
# On Windows:
.venv\Scripts\activate
# On macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```
The API docs will be available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Run the Frontend App
Navigate to `/frontend`:
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Running with Docker Compose (Recommended)

To spin up the entire stack (PostgreSQL database, FastAPI backend, and React frontend) automatically:

1. Make sure you have Docker and Docker Compose installed and running.
2. Run the following command in the project root:
   ```bash
   docker-compose up --build
   ```
3. Once running:
   - **Frontend Dashboard**: [http://localhost:3000](http://localhost:3000)
   - **Backend API**: [http://localhost:8000](http://localhost:8000)
   - **API Docs (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
   - **PostgreSQL**: port `5432`

---

## Project Structure

```
├── backend/
│   ├── main.py            # FastAPI main application & routes
│   ├── database.py        # SQLAlchemy engine, models, and session mapping
│   ├── schemas.py         # Pydantic validation schemas
│   ├── test_api.py        # Backend verification tests
│   ├── requirements.txt   # Python dependencies
│   └── Dockerfile         # Backend production container configuration
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # Top-level React container (Views, Forms, Modals)
│   │   ├── index.css      # Core Vanilla CSS design system
│   │   ├── api.js         # API integration client
│   │   └── main.jsx       # React DOM mount point
│   ├── nginx.conf         # Production Nginx SPA proxy server config
│   ├── Dockerfile         # Multi-stage frontend container configuration
│   └── package.json       # Node package manager config
├── docker-compose.yml     # Service orchestration configuration
├── DEPLOYMENT.md          # Step-by-step public deployment guide
└── README.md              # Project documentation
```
