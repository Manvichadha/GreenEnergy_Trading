import paho.mqtt.client as mqtt
import time
import json
import random
import math
import os
from datetime import datetime, timezone

# MQTT settings
BROKER = "localhost"   # if running locally, or container name "mosquitto" if inside Docker
PORT = 1883
TOPIC = "energy/meter"

# Create client
client = mqtt.Client(callback_api_version=mqtt.CallbackAPIVersion.VERSION2)
client.connect(BROKER, PORT, 60)
# Start network loop (ensures reliable publishing)
client.loop_start()

# Simulate readings - use user_id directly since each user has one meter
USER_ID = os.environ.get("USER_ID", "1")  # Default to user 1 if not set

def generate_realistic_consumption():
    """Generate realistic energy consumption (5-7 kWh per day average)"""
    now = datetime.now(timezone.utc)
    hour = now.hour
    day_of_week = now.weekday()  # 0=Monday, 6=Sunday
    
    # Base consumption pattern (kWh per 15-minute interval)
    # Target: 5-7 kWh per day = 0.21-0.29 kWh per hour = 0.05-0.07 kWh per 15min
    
    # Time-of-day pattern (higher during day/evening)
    if 6 <= hour < 9:  # Morning peak
        base_multiplier = 1.5
    elif 18 <= hour < 22:  # Evening peak
        base_multiplier = 1.8
    elif 22 <= hour or hour < 6:  # Night (low)
        base_multiplier = 0.3
    else:  # Daytime
        base_multiplier = 1.0
    
    # Weekend pattern (slightly higher consumption)
    if day_of_week >= 5:  # Weekend
        base_multiplier *= 1.2
    
    # Base consumption per 15-minute interval (target 0.05-0.07 kWh)
    base_consumption = 0.06  # 0.06 kWh per 15min = 5.76 kWh per day
    
    # Add realistic variation
    variation = random.gauss(0, 0.02)  # Normal distribution with small variance
    
    # Calculate final consumption
    consumption = max(0.01, base_consumption * base_multiplier + variation)
    
    return round(consumption, 3)

while True:
    reading = {
        "user_id": USER_ID,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "consumption_kwh": generate_realistic_consumption()
    }
    payload = json.dumps(reading)
    client.publish(TOPIC, payload)
    print("Published:", payload)

    # Wait 15 minutes in real life → here use shorter (e.g., 5s) for testing
    time.sleep(5)
