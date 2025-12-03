import paho.mqtt.client as mqtt
import psycopg2
import json

# MQTT settings
BROKER = "localhost"
PORT = 1883
TOPIC = "energy/meter"

# Database connection settings
conn = psycopg2.connect(
    host="localhost",
    database="energy_data",
    user="divyanshagrawal",
    password=""
)
cursor = conn.cursor()

# Ensure extension/table/hypertable exist
cursor.execute(
    """
    CREATE TABLE IF NOT EXISTS meter_readings (
        user_id INTEGER,
        ts TIMESTAMPTZ NOT NULL,
        consumption_kwh DOUBLE PRECISION
    );
    """
)
# Optional: basic index for faster time queries. If not owner, skip.
try:
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_meter_readings_ts ON meter_readings (ts);")
    conn.commit()
except Exception as e:
    conn.rollback()
    print("Warning: could not create index idx_meter_readings_ts (likely not table owner). Continuing.")

# MQTT callback
def on_message(client, userdata, msg):
    data = json.loads(msg.payload.decode())
    # Use user_id directly - each user has one meter
    user_id = data.get("user_id", 1)  # Default to user 1 if not specified
    
    cursor.execute(
        "INSERT INTO meter_readings (user_id, ts, consumption_kwh) VALUES (%s, %s, %s)",
        (user_id, data["timestamp"], data["consumption_kwh"])
    )
    conn.commit()
    print("Inserted:", data, "with user_id:", user_id)

# Setup MQTT (use Callback API v2 to avoid deprecation warning)
client = mqtt.Client(callback_api_version=mqtt.CallbackAPIVersion.VERSION2)
client.on_message = on_message
client.connect(BROKER, PORT, 60)
client.subscribe(TOPIC)
client.loop_forever()
