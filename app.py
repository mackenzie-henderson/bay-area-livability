import random

from flask import Flask, redirect, request, render_template, send_from_directory

app = Flask(__name__, static_folder="static")


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/robots.txt")
def serve_static_file():
    return send_from_directory(app.static_folder, request.path[1:]) # type: ignore


# Errors

@app.errorhandler(404)
def page_not_found(e):
    return "Page not found", 404


if __name__ == "__main__":
    app.run()
