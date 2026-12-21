## Setup (MLflow tracking with Databricks)

Experiments are tracked with MLflow on Databricks Free Edition.

1. Create a free account at https://www.databricks.com/learn/free-edition
2. Go to **Settings → Developer → Access tokens → Generate new token** and copy it.
3. In Colab, click the 🔑 **Secrets** icon, add a secret named `DATABRICKS_TOKEN`, paste the token, and turn on **Notebook access**.
4. Change `DATABRICKS_HOST` in the first MLflow cell to your own workspace URL.
5. When you run a notebook for the first time, Colab asks for secret access. Click **Grant access**. Colab asks this once for each notebook.

> Never paste the token directly into code or commit it to GitHub.
