# YouTube Comment Sentiment

[![CI/CD](https://github.com/Samriddhi-Singh15/yt-comment-sentiment-analysis/actions/workflows/cicd.yaml/badge.svg)](https://github.com/Samriddhi-Singh15/yt-comment-sentiment-analysis/actions/workflows/cicd.yaml)
![Python 3.13](https://img.shields.io/badge/python-3.13-blue)

**A Chrome plugin that reads up to 500 comments on a YouTube video and shows how people feel about it.** Behind it is a full MLOps pipeline that trains, tests and promotes the model by itself, running entirely on free tools.

![The plugin open on a YouTube video, showing 51% positive, 41% neutral and 8% negative comments](images/plugin_demo.png)

*Real output on 500 comments. Click a bar to read the comments behind it, most liked first.*

| | First model (Random Forest) | Current model (LightGBM) |
|---|---|---|
| Accuracy | 65% | **87%** |
| Negative comments caught | under 1% | **78%** |

*Both measured on the same 7,359 comments, which neither model saw in training.*

**Built with:** Python, LightGBM, scikit-learn, DVC, MLflow, Databricks, GitHub Actions, Flask, Docker, Render, JavaScript

## How it works

```mermaid
flowchart TB
    subgraph train["Training: runs when the code changes"]
        direction LR
        A[Reddit<br/>comments] --> B["DVC pipeline<br/>clean, train, evaluate"] --> C["MLflow on<br/>Databricks"] --> D{"Tests<br/>pass?"}
        D -- yes --> E["Goes live"]
        D -- no --> F["Old model stays"]
    end
    subgraph live["Live app: runs when you click the plugin"]
        direction LR
        H[YouTube API] -- comments --> G[Chrome plugin]
        G -- comments --> I["Flask API<br/>Docker on Render"]
        I -- sentiments --> G
    end
    train -- "tested model, loaded when the API starts" --> live
```

A new model only goes live if it scores at least **80% accuracy** and catches at least **70% of negative comments** on 2,000 test comments. The API tests must pass too. See the [tests](tests) and the [workflow](.github/workflows/cicd.yaml).

## What I learned building it

**1. Good accuracy can hide a useless model.** The first model scored 65%, but it caught only 7 of 1,671 negative comments. Those are the ones a creator most needs to see. Moving to TF-IDF and LightGBM with balanced class weights raised that to 1,306, and the automated tests now check it on every run.

**2. Check a score that looks too good.** The saved run of one [LightGBM experiment](notebook/07_LightGBM_with_hyperparameter_tuning.ipynb) shows 91%, higher than the final model. Its training log shows why: it had only two classes, because every negative comment had been dropped by mistake. With all three classes back, the same setup scores about 80%. The 87% model is tested on all three.

**3. The labels were not written by people.** I compared the dataset with TextBlob, a simple rule-based tool, and they agree on 99.99% of 36,793 comments. So 87% means "agrees with TextBlob", not "agrees with humans". This is the biggest limit of the project, and the first thing I want to fix.

**4. Free hosting forces better code.** The API has 512 MB of memory. Its input is a table of 10,000 word columns that is almost all zeros, so I pass it to the model in sparse form. In a test container with the same limits, 500 comments went from at least 12 seconds to about 2.

## Results

LightGBM on 7,359 test comments ([confusion matrix](confusion_matrix_Test%20Data.png)):

| Class | Precision | Recall | Comments |
|---|---|---|---|
| Negative | 0.81 | 0.78 | 1,671 |
| Neutral | 0.86 | 0.96 | 2,587 |
| Positive | 0.91 | 0.84 | 3,101 |

## Try the plugin

1. Click **Code → Download ZIP** on this page and unzip it.
2. Get a free **YouTube Data API v3** key from [Google Cloud Console](https://console.cloud.google.com/).
3. In the `chrome_plugin` folder, make a file called `config.js` with your key:
   ```javascript
   const API_KEY = "your-key-here";
   ```
4. Open `chrome://extensions` and turn on **Developer mode**.
5. Click **Load unpacked** and choose the `chrome_plugin` folder.
6. Open a YouTube video and click the plugin.

> The API sleeps when nobody uses it. If the plugin says it is waking up, wait about 3 minutes and open it again.

<details>
<summary><b>Call the API directly</b></summary>

```bash
curl -X POST https://yt-comment-sentiment-analysis-jnnl.onrender.com/predict \
  -H "Content-Type: application/json" \
  -d '{"comments": ["This is the best video, I love it", "worst video ever, terrible"]}'
```

Each comment comes back with a `sentiment`: `1` positive, `0` neutral, `-1` negative.

</details>

<details>
<summary><b>Run the training pipeline yourself</b></summary>

You need Python 3.13 and a free [Databricks](https://www.databricks.com/learn/free-edition) account. On a Mac, also run `brew install libomp`.

```bash
git clone https://github.com/Samriddhi-Singh15/yt-comment-sentiment-analysis.git
cd yt-comment-sentiment-analysis
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt pytest
```

Make a file called `.env` in the main folder. Git ignores it, so your token stays private.

```
DATABRICKS_HOST=https://your-workspace.cloud.databricks.com
DATABRICKS_TOKEN=your-token
```

Then train, test and start the API:

```bash
dvc repro
MODEL_ALIAS=staging python -m pytest tests
MODEL_ALIAS=staging python flask_app/app.py
```

</details>

## Project structure

```
chrome_plugin/       the plugin
flask_app/           the API
src/                 pipeline steps: load, clean, train, evaluate, register
tests/               checks a model must pass before it goes live
scripts/             moves a tested model to production
notebook/            17 experiments that led to the final model
dvc.yaml             the order of the pipeline steps
params.yaml          model settings
.github/workflows/   the CI/CD workflow
Dockerfile           builds the API container
```

## Limits and next steps

- **Labels:** label real YouTube comments by hand and measure against people.
- **Language:** the model learned from English Reddit comments, so Hinglish and sarcasm are weak. Next, I want to try a pretrained multilingual transformer.

## Credits

This started as a CampusX course project built on AWS. I rebuilt it on free tools and designed my own plugin interface. The saved outputs in many notebooks, including 7 to 17, are from the course's reference run. The numbers in the tables above come from the pipeline in this repo and a baseline re-run on the same test split. Data: [Reddit sentiment dataset](https://github.com/Himanshu-1703/reddit-sentiment-analysis).

- [ ] `8_SVM` (~3.5 hrs), reference ~83%
