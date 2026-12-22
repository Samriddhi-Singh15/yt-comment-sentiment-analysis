## Setup (MLflow tracking with Databricks)

Experiments are tracked with MLflow on Databricks Free Edition.

1. Create a free account at https://www.databricks.com/learn/free-edition
2. Go to **Settings → Developer → Access tokens → Generate new token** and copy it.
3. In Colab, click the 🔑 **Secrets** icon, add a secret named `DATABRICKS_TOKEN`, paste the token, and turn on **Notebook access**.
4. Change `DATABRICKS_HOST` in the first MLflow cell to your own workspace URL.
5. When you run a notebook for the first time, Colab asks for secret access. Click **Grant access**. Colab asks this once for each notebook.

> Never paste the token directly into code or commit it to GitHub.






















## TODO
Unless noted, saved outputs in notebooks 6-13 are from the reference run, not mine.

Fast:
- [ ] `11_Naive_Bayes` (~1 sec), reference ~67%
- [ ] `9_Logistic_Regression` (under 1 min), reference ~78%
- [ ] `7_LightGBM` (~2 min), reference ~91%, likely inflated by SMOTE before the split
- [ ] `12_Random_Forest` (~4 min), reference ~71%
- [ ] `10_KNN` (~7 min), reference ~59%

Slow:
- [ ] `6_XGBoost` (1 hr+), my partial run: 3 of 30 trials, best ~78%
- [ ] `13_LightGBM_detailed` (~3 hrs), reference ~82%
- [ ] `8_SVM` (~3.5 hrs), reference ~83%
