import pandas as pd
from sklearn.metrics import accuracy_score, recall_score

from flask_app.app import model, vectorizer  # fails here if the model can't load


def to_table(comments):
    numbers = vectorizer.transform(comments)
    return pd.DataFrame(numbers.toarray(), columns=vectorizer.get_feature_names_out())


def test_signature():
    """The vectorizer makes exactly the columns the model expects."""
    table = to_table(["good video", "bad video"])
    assert list(table.columns) == model.metadata.get_input_schema().input_names()
    assert len(model.predict(table)) == 2


def test_performance():
    """The model is good enough on comments it never saw in training."""
    test_data = pd.read_csv("data/interim/test_processed.csv").fillna("")
    test_data = test_data.sample(2000, random_state=42)
    predictions = model.predict(to_table(test_data["clean_comment"]))

    accuracy = accuracy_score(test_data["category"], predictions)
    negative_recall = recall_score(test_data["category"], predictions, labels=[-1], average="macro")
    print(f"accuracy {accuracy:.2f}, negative recall {negative_recall:.2f}")

    assert accuracy >= 0.80
    assert negative_recall >= 0.70  # my first model missed almost all negative comments