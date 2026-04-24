"""
PriceIQ — XGBoost Demand Model Training
Trains on sales_history data from Supabase with 5-fold cross-validation.
"""
import os
import numpy as np
import pandas as pd
from sklearn.model_selection import cross_val_score
from sklearn.preprocessing import LabelEncoder
from xgboost import XGBRegressor
import joblib

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env.local'))
except ImportError:
    pass

FEATURES = [
    "price", "hour_of_day", "day_of_week", "is_weekend",
    "stock_qty", "sales_velocity_7d", "category_encoded", "price_log"
]

def fetch_sales_data():
    """Fetch sales_history from Supabase."""
    from supabase import create_client
    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        print("WARNING: Supabase credentials not set. Using synthetic data.")
        return generate_synthetic_data()
    
    client = create_client(url, key)
    response = client.table("sales_history").select("*").execute()
    
    if not response.data or len(response.data) < 100:
        print(f"Only {len(response.data) if response.data else 0} records. Using synthetic + real data.")
        synthetic = generate_synthetic_data()
        if response.data:
            real_df = pd.DataFrame(response.data)
            return pd.concat([real_df, synthetic], ignore_index=True)
        return synthetic
    
    return pd.DataFrame(response.data)

def generate_synthetic_data(n=2000):
    """Generate realistic synthetic sales data for bootstrapping."""
    np.random.seed(42)
    categories = ["Phones", "Audio", "Laptops", "Tablets", "Wearables", "Accessories"]
    le = LabelEncoder()
    le.fit(categories)
    
    records = []
    for _ in range(n):
        cat = np.random.choice(categories)
        cat_encoded = le.transform([cat])[0]
        
        price_ranges = {
            "Phones": (18000, 130000), "Audio": (800, 28000),
            "Laptops": (70000, 180000), "Tablets": (33000, 110000),
            "Wearables": (25000, 50000), "Accessories": (1500, 5500)
        }
        pmin, pmax = price_ranges[cat]
        price = np.random.uniform(pmin, pmax)
        hour = np.random.randint(0, 24)
        day = np.random.randint(0, 7)
        is_weekend = int(day >= 5)
        stock = np.random.randint(1, 25)
        velocity = np.random.uniform(0.5, 15)
        
        # Demand formula
        base = 50
        demand = (
            base
            - 0.0003 * price
            + 5 * (velocity / 10)
            + 8 * is_weekend
            + 6 * (1 if 19 <= hour <= 22 else 0)
            + 3 * (1 if 12 <= hour <= 14 else 0)
            - 2 * (1 if 0 <= hour <= 6 else 0)
            - 3 * (cat_encoded / len(categories))
            + np.random.normal(0, 5)
        )
        demand = max(1, int(demand))
        
        records.append({
            "price": round(price), "units_sold": demand,
            "hour_of_day": hour, "day_of_week": day,
            "is_weekend": is_weekend, "stock_qty": stock,
            "category": cat, "sales_velocity_7d": round(velocity, 1)
        })
    
    return pd.DataFrame(records)

def prepare_features(df):
    """Prepare feature matrix from raw data."""
    le = LabelEncoder()
    df = df.copy()
    
    df["price"] = pd.to_numeric(df["price"], errors="coerce").fillna(0)
    df["units_sold"] = pd.to_numeric(df["units_sold"], errors="coerce").fillna(0)
    
    if "hour_of_day" not in df.columns:
        df["hour_of_day"] = 12
    if "day_of_week" not in df.columns:
        df["day_of_week"] = 3
    if "is_weekend" not in df.columns:
        df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
    if "stock_qty" not in df.columns:
        df["stock_qty"] = 5
    if "sales_velocity_7d" not in df.columns:
        df["sales_velocity_7d"] = df["units_sold"].rolling(7, min_periods=1).mean()
    
    df["category_encoded"] = le.fit_transform(df.get("category", pd.Series(["Unknown"] * len(df))).fillna("Unknown"))
    df["price_log"] = np.log1p(df["price"])
    
    return df, le

def train():
    """Train XGBoost model with 5-fold cross-validation."""
    print("=" * 50)
    print("PriceIQ — Training Demand Model")
    print("=" * 50)
    
    df = fetch_sales_data()
    print(f"\nDataset: {len(df)} records")
    
    df, label_encoder = prepare_features(df)
    
    X = df[FEATURES].fillna(0)
    y = df["units_sold"].clip(0, 500)
    
    print(f"Features: {FEATURES}")
    print(f"Target range: {y.min():.0f} - {y.max():.0f} units")
    
    model = XGBRegressor(
        n_estimators=300, learning_rate=0.05,
        max_depth=6, subsample=0.8,
        colsample_bytree=0.8, random_state=42,
        reg_alpha=0.1, reg_lambda=1.0
    )
    
    # 5-fold cross-validation
    scores = cross_val_score(model, X, y, cv=5, scoring="r2")
    print(f"\n5-Fold CV R² scores: {[f'{s:.4f}' for s in scores]}")
    print(f"Mean R²: {scores.mean():.4f} ± {scores.std():.4f}")
    
    # Train final model on all data
    model.fit(X, y, verbose=False)
    
    # Save model
    model_dir = os.path.join(os.path.dirname(__file__), "..", "public", "models")
    os.makedirs(model_dir, exist_ok=True)
    model_path = os.path.join(model_dir, "demand_model.pkl")
    joblib.dump({"model": model, "features": FEATURES, "label_encoder": label_encoder}, model_path)
    print(f"\nModel saved → {model_path}")
    print("=" * 50)
    
    return model

if __name__ == "__main__":
    train()
