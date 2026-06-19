import sys
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

# Import FastAPI app and DB configurations
from main import app
from database import Base, get_db

# Setup a clean, temporary SQLite in-memory database for testing
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, 
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# Override get_db dependency
def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

# Create test tables
Base.metadata.create_all(bind=engine)
client = TestClient(app)

def run_tests():
    print("Starting API Test Suite...")
    
    # 1. Test Product Creation
    print("\n--- Test Case 1: Create Product ---")
    p1_data = {"name": "Test Laptop", "sku": "LAP123", "price": 999.99, "quantity": 10}
    response = client.post("/products", json=p1_data)
    assert response.status_code == 201, f"Failed: {response.text}"
    p1_id = response.json()["id"]
    print("Success: Product created with ID:", p1_id)
    
    # 2. Test Duplicate SKU
    print("\n--- Test Case 2: Duplicate Product SKU ---")
    response = client.post("/products", json=p1_data)
    assert response.status_code == 400, "Failed: Allowed duplicate SKU"
    assert "already exists" in response.json()["detail"], f"Failed: {response.text}"
    print("Success: Duplicate SKU rejected as expected")
    
    # 3. Test Invalid Price / Quantity
    print("\n--- Test Case 3: Invalid Product Constraints ---")
    invalid_product = {"name": "Cheap Keyboard", "sku": "KEY123", "price": -5.00, "quantity": -10}
    response = client.post("/products", json=invalid_product)
    assert response.status_code == 422 or response.status_code == 400, f"Failed: Allowed invalid product: {response.text}"
    print("Success: Invalid constraints rejected as expected")
    
    # 4. Test Customer Creation
    print("\n--- Test Case 4: Create Customer ---")
    c1_data = {"name": "Alice Smith", "email": "alice@example.com", "phone": "1234567890"}
    response = client.post("/customers", json=c1_data)
    assert response.status_code == 201, f"Failed: {response.text}"
    c1_id = response.json()["id"]
    print("Success: Customer created with ID:", c1_id)
    
    # 5. Test Duplicate Customer Email
    print("\n--- Test Case 5: Duplicate Customer Email ---")
    response = client.post("/customers", json=c1_data)
    assert response.status_code == 400, "Failed: Allowed duplicate email"
    assert "already exists" in response.json()["detail"], f"Failed: {response.text}"
    print("Success: Duplicate email rejected as expected")
    
    # 6. Test Successful Order (Deducts Stock)
    print("\n--- Test Case 6: Create Order (Success, Stock Deducted) ---")
    order_data = {
        "customer_id": c1_id,
        "items": [
            {"product_id": p1_id, "quantity": 4}
        ]
    }
    response = client.post("/orders", json=order_data)
    assert response.status_code == 201, f"Failed: {response.text}"
    order_json = response.json()
    assert order_json["total_amount"] == "3999.96", f"Total incorrect: {order_json['total_amount']}"
    order_id = order_json["id"]
    print("Success: Order created with ID:", order_id)
    
    # Verify stock was reduced (originally 10, ordered 4, should be 6)
    response = client.get(f"/products/{p1_id}")
    assert response.json()["quantity"] == 6, f"Stock not reduced correctly: {response.json()['quantity']}"
    print("Success: Product stock reduced from 10 to 6")
    
    # 7. Test Order with Insufficient Stock
    print("\n--- Test Case 7: Order Insufficient Stock ---")
    insufficient_order = {
        "customer_id": c1_id,
        "items": [
            {"product_id": p1_id, "quantity": 10}  # Required 10, but only 6 left
        ]
    }
    response = client.post("/orders", json=insufficient_order)
    assert response.status_code == 400, f"Failed: Allowed order with insufficient stock: {response.text}"
    assert "Insufficient stock" in response.json()["detail"], f"Unexpected error detail: {response.text}"
    print("Success: Insufficient stock order rejected as expected")
    
    # 8. Test Cancel/Delete Order (Restores Stock)
    print("\n--- Test Case 8: Delete Order (Restores Stock) ---")
    response = client.delete(f"/orders/{order_id}")
    assert response.status_code == 200, f"Failed to delete order: {response.text}"
    
    # Verify stock restored to 10
    response = client.get(f"/products/{p1_id}")
    assert response.json()["quantity"] == 10, f"Stock not restored correctly: {response.json()['quantity']}"
    print("Success: Order cancelled and stock restored to 10")
    
    print("\nAll API Test Cases Passed Successfully!")

if __name__ == "__main__":
    try:
        run_tests()
    except AssertionError as ae:
        print("\n[TEST ERROR] Test case failed assertions!")
        print(ae)
        sys.exit(1)
    except Exception as e:
        print("\n[UNEXPECTED ERROR] Test run failed!")
        import traceback
        traceback.print_exc()
        sys.exit(1)
