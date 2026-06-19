from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
from decimal import Decimal

from database import get_db, init_db, Product, Customer, Order, OrderItem
import schemas

app = FastAPI(
    title="Inventory & Order Management System API",
    description="Backend API for managing products, customers, and orders with stock validation.",
    version="1.0.0"
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For production, restrict to actual frontend domains
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup_event():
    # Initialize DB tables on startup
    init_db()


# ==========================================
# PRODUCT ENDPOINTS
# ==========================================

@app.post("/products", response_model=schemas.ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(product_in: schemas.ProductCreate, db: Session = Depends(get_db)):
    # Check for existing SKU
    existing_product = db.query(Product).filter(Product.sku == product_in.sku).first()
    if existing_product:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Product with SKU '{product_in.sku}' already exists."
        )
    
    db_product = Product(
        name=product_in.name,
        sku=product_in.sku,
        price=product_in.price,
        quantity=product_in.quantity
    )
    db.add(db_product)
    try:
        db.commit()
        db.refresh(db_product)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Database integrity violation. Ensure SKU is unique."
        )
    return db_product

@app.get("/products", response_model=List[schemas.ProductOut])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).order_by(Product.id.asc()).all()

@app.get("/products/{id}", response_model=schemas.ProductOut)
def get_product(id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {id} not found."
        )
    return product

@app.put("/products/{id}", response_model=schemas.ProductOut)
def update_product(id: int, product_in: schemas.ProductUpdate, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {id} not found."
        )
    
    update_data = product_in.dict(exclude_unset=True)
    
    # Check SKU uniqueness if SKU is being updated
    if "sku" in update_data and update_data["sku"] != product.sku:
        existing_sku = db.query(Product).filter(Product.sku == update_data["sku"]).first()
        if existing_sku:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product with SKU '{update_data['sku']}' already exists."
            )
            
    for key, value in update_data.items():
        setattr(product, key, value)
        
    try:
        db.commit()
        db.refresh(product)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Database integrity violation. Ensure SKU is unique."
        )
    return product

@app.delete("/products/{id}", status_code=status.HTTP_200_OK)
def delete_product(id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Product with ID {id} not found."
        )
    
    # Check if there are order items referencing this product
    referencing_items = db.query(OrderItem).filter(OrderItem.product_id == id).first()
    if referencing_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete product as it is referenced in one or more orders."
        )

    db.delete(product)
    db.commit()
    return {"message": f"Product with ID {id} successfully deleted."}


# ==========================================
# CUSTOMER ENDPOINTS
# ==========================================

@app.post("/customers", response_model=schemas.CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(customer_in: schemas.CustomerCreate, db: Session = Depends(get_db)):
    # Check for existing email
    existing_customer = db.query(Customer).filter(Customer.email == customer_in.email).first()
    if existing_customer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Customer with email '{customer_in.email}' already exists."
        )
    
    db_customer = Customer(
        name=customer_in.name,
        email=customer_in.email,
        phone=customer_in.phone
    )
    db.add(db_customer)
    try:
        db.commit()
        db.refresh(db_customer)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Database integrity violation. Ensure email is unique."
        )
    return db_customer

@app.get("/customers", response_model=List[schemas.CustomerOut])
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).order_by(Customer.id.asc()).all()

@app.get("/customers/{id}", response_model=schemas.CustomerOut)
def get_customer(id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer with ID {id} not found."
        )
    return customer

@app.delete("/customers/{id}", status_code=status.HTTP_200_OK)
def delete_customer(id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == id).first()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer with ID {id} not found."
        )
    
    # Notice: In model, Order.customer_id is SET NULL on delete. So deleting customer won't break DB referential integrity,
    # it will just set customer_id to null for their orders.
    db.delete(customer)
    db.commit()
    return {"message": f"Customer with ID {id} successfully deleted."}


# ==========================================
# ORDER ENDPOINTS
# ==========================================

@app.post("/orders", response_model=schemas.OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(order_in: schemas.OrderCreate, db: Session = Depends(get_db)):
    # Check if customer exists
    customer = db.query(Customer).filter(Customer.id == order_in.customer_id).first()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Customer with ID {order_in.customer_id} does not exist."
        )
    
    # To prevent concurrent stock deduction anomalies, we lock the rows we are reading/modifying.
    # Note: On SQLite, with_for_update() is largely ignored or falls back, but on PostgreSQL it locks rows.
    # We aggregate quantities by product_id in case the client sends duplicate items in the list.
    items_to_process = {}
    for item in order_in.items:
        items_to_process[item.product_id] = items_to_process.get(item.product_id, 0) + item.quantity

    order_items_to_create = []
    total_amount = Decimal("0.00")

    try:
        for product_id, quantity in items_to_process.items():
            # Query product with lock
            product = db.query(Product).filter(Product.id == product_id).with_for_update().first()
            if not product:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Product with ID {product_id} does not exist."
                )
            
            # Validate stock sufficiency
            if product.quantity < quantity:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for product '{product.name}' (SKU: {product.sku}). Available: {product.quantity}, Requested: {quantity}."
                )
            
            # Deduct inventory stock
            product.quantity -= quantity
            
            # Accumulate total order cost
            item_total = product.price * quantity
            total_amount += item_total
            
            # Create OrderItem object to insert later
            order_item = OrderItem(
                product_id=product_id,
                quantity=quantity,
                unit_price=product.price
            )
            order_items_to_create.append(order_item)

        # Create Order object
        db_order = Order(
            customer_id=order_in.customer_id,
            total_amount=total_amount,
            items=order_items_to_create
        )
        
        db.add(db_order)
        db.commit()
        
        # Load relationships explicitly before returning
        db.refresh(db_order)
        return db_order

    except HTTPException as he:
        db.rollback()
        raise he
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred while creating order: {str(e)}"
        )

@app.get("/orders", response_model=List[schemas.OrderOut])
def get_orders(db: Session = Depends(get_db)):
    return db.query(Order).order_by(Order.id.desc()).all()

@app.get("/orders/{id}", response_model=schemas.OrderOut)
def get_order(id: int, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Order with ID {id} not found."
        )
    return order

@app.delete("/orders/{id}", status_code=status.HTTP_200_OK)
def delete_order(id: int, db: Session = Depends(get_db)):
    # Cancel/Delete an order and restore stock
    order = db.query(Order).filter(Order.id == id).with_for_update().first()
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Order with ID {id} not found."
        )
    
    try:
        # Restore stock for each item in the order
        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).with_for_update().first()
            if product:
                product.quantity += item.quantity
                
        db.delete(order)
        db.commit()
        return {"message": f"Order with ID {id} successfully cancelled and product stocks restored."}
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred while cancelling order: {str(e)}"
        )


# ==========================================
# DASHBOARD ENDPOINT
# ==========================================

@app.get("/dashboard/stats", response_model=schemas.DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db)):
    total_products = db.query(Product).count()
    total_customers = db.query(Customer).count()
    total_orders = db.query(Order).count()
    
    # Fetch products with quantity < 10 as low stock products
    low_stock_products = db.query(Product).filter(Product.quantity < 10).order_by(Product.quantity.asc()).all()
    
    return schemas.DashboardStats(
        total_products=total_products,
        total_customers=total_customers,
        total_orders=total_orders,
        low_stock_products=low_stock_products
    )
