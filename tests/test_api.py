from flask_app.app import app

client = app.test_client()


def test_home():
    assert client.get("/").status_code == 200


def test_predict():
    comments = ["This is the best video, I love it", "worst video ever, terrible"]
    response = client.post("/predict", json={"comments": comments})
    assert response.status_code == 200
    assert [row["sentiment"] for row in response.json] == [1, -1]


def test_predict_without_comments():
    assert client.post("/predict", json={}).status_code == 400