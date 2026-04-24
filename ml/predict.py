"""
PriceIQ — Demand Prediction
Loads trained model and predicts demand at multiple price points.
"""
import os
import numpy as np
import pandas as pd
import joblib
import json

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "public", "models", "demand_model.pkl")

def load_model():
    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(f"Model not found at {MODEL_PATH}. Run train_model.py first.")
    return joblib.load(MODEL_PATH)

def predict_demand_curve(current_price, cost_price, min_price, max_price, 
                          stock, category="Phones", n_points=5):
    """Predict demand at n price points to build a demand curve."""
    bundle = load_model()
    model = bundle["model"]
    features = bundle["features"]
    le = bundle["label_encoder"]
    
    safe_min = max(min_price, cost_price * 1.08)
    step = (max_price - safe_min) / (n_points - 1) if n_points > 1 else 0
    
    results = []
    for i in range(n_points):
        price = round(safe_min + step * i)
        
        cat_encoded = 0
        try:
            cat_encoded = le.transform([category])[0]
        except (ValueError, AttributeError):
            pass
        
        row = {
            "price": price,
            "hour_of_day": 14,
            "day_of_week": 3,
            "is_weekend": 0,
            "stock_qty": stock,
            "sales_velocity_7d": 5.0,
            "category_encoded": cat_encoded,
            "price_log": np.log1p(price),
        }
        
        X = pd.DataFrame([row])[features]
        pred = max(0, float(model.predict(X)[0]))
        results.append({"price": price, "predicted_demand": round(pred, 1)})
    
    return results

if __name__ == "__main__":
    curve = predict_demand_curve(
        current_price=79900, cost_price=71000,
        min_price=72000, max_price=89000,
        stock=5, category="Phones"
    )
    print(json.dumps(curve, indent=2))
