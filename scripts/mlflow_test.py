import random
import mlflow
from dotenv import load_dotenv

load_dotenv()  # open the .env locker for the token

mlflow.set_tracking_uri("databricks")
mlflow.set_experiment("/Shared/mlflow-test")

with mlflow.start_run():
    mlflow.log_param("param1", random.randint(1, 100))
    mlflow.log_metric("metric1", random.random())
    print("Mic check passed!")