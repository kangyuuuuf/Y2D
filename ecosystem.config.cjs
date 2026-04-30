module.exports = {
  apps: [
    {
      name: "y2d-bot",
      cwd: __dirname,
      script: "./start-bot-with-conda.sh",
      interpreter: "bash",
      env: {
        NODE_ENV: "production",
        CONDA_ENV_NAME: "yt311",
      },
    },
  ],
};
