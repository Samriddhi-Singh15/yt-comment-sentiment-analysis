import re
import pickle

import mlflow
import nltk
import pandas as pd
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer

load_dotenv()  # open the .env locker for the token
nltk.download("stopwords")
nltk.download("wordnet")

app = Flask(__name__)
CORS(app)  # lets the Chrome plugin talk to this app

stop_words = set(stopwords.words("english")) - {"not", "but", "however", "no", "yet"}
lemmatizer = WordNetLemmatizer()


def preprocess_comment(comment):
    """Clean a comment the same way as in training."""
    comment = comment.lower().strip()
    comment = re.sub(r"\n", " ", comment)
    comment = re.sub(r"[^A-Za-z0-9\s!?.,]", "", comment)
    words = [word for word in comment.split() if word not in stop_words]
    return " ".join(lemmatizer.lemmatize(word) for word in words)


def load_model_and_vectorizer(model_name, alias):
    """Load the chef and its own translator, both from Databricks."""
    mlflow.set_tracking_uri("databricks")
    model = mlflow.pyfunc.load_model(f"models:/{model_name}@{alias}")
    # Take the vectorizer from the same training run, so the two always match
    vectorizer_path = mlflow.artifacts.download_artifacts(
        run_id=model.metadata.run_id, artifact_path="tfidf_vectorizer.pkl"
    )
    with open(vectorizer_path, "rb") as file:
        vectorizer = pickle.load(file)
    return model, vectorizer


model, vectorizer = load_model_and_vectorizer(
    "workspace.default.yt_chrome_plugin_model",
    "staging",
)


@app.route("/")
def home():
    return "Welcome to my Flask API"


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True) or {}
    comments = data.get("comments")
    if not comments:
        return jsonify({"error": "No comments provided"}), 400

    cleaned = [preprocess_comment(comment) for comment in comments]
    numbers = vectorizer.transform(cleaned)
    table = pd.DataFrame(numbers.toarray(), columns=vectorizer.get_feature_names_out())
    predictions = model.predict(table)

    return jsonify([
        {"comment": comment, "sentiment": int(sentiment)}
        for comment, sentiment in zip(comments, predictions)
    ])


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001)