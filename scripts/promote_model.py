import mlflow
from dotenv import load_dotenv

load_dotenv()  # open the .env locker for the token
mlflow.set_tracking_uri("databricks")

MODEL_NAME = "workspace.default.yt_chrome_plugin_model"

client = mlflow.MlflowClient()
version = client.get_model_version_by_alias(MODEL_NAME, "staging").version
client.set_registered_model_alias(MODEL_NAME, "production", version)
print(f"Version {version} is now in production")