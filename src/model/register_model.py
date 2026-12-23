# register model

import json
import mlflow
import logging
from dotenv import load_dotenv

load_dotenv()  # open the .env locker for the token

mlflow.set_tracking_uri("databricks")

# logging configuration
logger = logging.getLogger('model_registration')
logger.setLevel('DEBUG')

console_handler = logging.StreamHandler()
console_handler.setLevel('DEBUG')

file_handler = logging.FileHandler('model_registration_errors.log')
file_handler.setLevel('ERROR')

formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
console_handler.setFormatter(formatter)
file_handler.setFormatter(formatter)

logger.addHandler(console_handler)
logger.addHandler(file_handler)


def load_model_info(file_path: str) -> dict:
    """Load the run ID and model path from the JSON file."""
    try:
        with open(file_path, 'r') as file:
            model_info = json.load(file)
        logger.debug('Model info loaded from %s', file_path)
        return model_info
    except Exception as e:
        logger.error('Could not load the model info: %s', e)
        raise


def register_model(model_name: str, model_info: dict):
    """Register the model and label it staging."""
    try:
        model_uri = f"runs:/{model_info['run_id']}/{model_info['model_path']}"

        # Register the model
        model_version = mlflow.register_model(model_uri, model_name)

        # Put the "staging" label on this version
        client = mlflow.tracking.MlflowClient()
        client.set_registered_model_alias(model_name, "staging", model_version.version)

        logger.debug(f'Model {model_name} version {model_version.version} registered with the staging label.')
    except Exception as e:
        logger.error('Error during model registration: %s', e)
        raise


def main():
    try:
        model_info = load_model_info('experiment_info.json')
        register_model("workspace.default.yt_chrome_plugin_model", model_info)
    except Exception as e:
        logger.error('Failed to complete the model registration process: %s', e)
        print(f"Error: {e}")
        raise


if __name__ == '__main__':
    main()