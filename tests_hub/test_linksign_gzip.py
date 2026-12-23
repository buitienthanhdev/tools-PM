import gzip

from flask import Flask, jsonify

from core import linksign


def test_signs_links_in_gzipped_json():
    app = Flask(__name__)

    @app.route("/x")
    def x():
        r = jsonify(url="/uploads/a.png", pad="x" * 3000)
        r.set_data(gzip.compress(r.get_data()))
        r.headers["Content-Encoding"] = "gzip"
        return r

    linksign.init_app(app)
    r = app.test_client().get("/x")
    body = gzip.decompress(r.data).decode()
    assert "/uploads/a.png?exp=" in body and "&sig=" in body
