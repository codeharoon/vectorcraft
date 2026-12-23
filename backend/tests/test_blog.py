from __future__ import annotations

import io
import os

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import blog_store, db
from app.main import app


@pytest.fixture()
def isolated_blog_client(tmp_path, monkeypatch):
    data_dir = tmp_path / "blog_data"
    monkeypatch.setattr(blog_store, "DATA_DIR", data_dir)
    monkeypatch.setattr(blog_store, "UPLOADS_DIR", data_dir / "uploads")
    monkeypatch.setenv("ADMIN_PASSWORD", "test-secret-pass")

    test_pg_url = os.environ.get("TEST_DATABASE_URL")
    if test_pg_url:
        monkeypatch.setenv("DATABASE_URL", test_pg_url)
    else:
        monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'test_orm.db'}")

    db.reset_engine()
    blog_store.reset_init_cache()
    if test_pg_url:
        db.Base.metadata.drop_all(bind=db.get_engine())

    yield TestClient(app)

    db.reset_engine()
    blog_store.reset_init_cache()


def test_public_blog_seeds_and_lists(isolated_blog_client: TestClient) -> None:
    res = isolated_blog_client.get("/api/blog/posts")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] >= 4
    assert len(body["categories"]) >= 3

    slug = body["posts"][0]["slug"]
    detail = isolated_blog_client.get(f"/api/blog/posts/{slug}")
    assert detail.status_code == 200
    assert detail.json()["post"]["slug"] == slug
    assert len(detail.json()["related"]) >= 1


def test_admin_auth_and_blog_crud_and_upload(isolated_blog_client: TestClient) -> None:
    # Unauthenticated request rejected
    unauth = isolated_blog_client.get("/api/admin/blog/posts")
    assert unauth.status_code == 401

    # Wrong password rejected
    bad_login = isolated_blog_client.post("/api/admin/login", json={"password": "wrong"})
    assert bad_login.status_code == 401

    # Valid login succeeds
    login = isolated_blog_client.post("/api/admin/login", json={"password": "test-secret-pass"})
    assert login.status_code == 200
    token = login.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload an image
    buf = io.BytesIO()
    Image.new("RGB", (64, 40), (212, 71, 38)).save(buf, format="PNG")
    up = isolated_blog_client.post(
        "/api/admin/blog/upload",
        headers=headers,
        files={"file": ("cover.png", buf.getvalue(), "image/png")},
    )
    assert up.status_code == 200
    media_url = up.json()["url"]
    assert media_url.startswith("/api/blog/media/")

    # Serve uploaded media
    media_res = isolated_blog_client.get(media_url)
    assert media_res.status_code == 200

    # Create draft post (hidden from public)
    created = isolated_blog_client.post(
        "/api/admin/blog/posts",
        headers=headers,
        json={
            "title": "My Custom Vector Workflow",
            "category": "Tutorials",
            "tags": ["SVG", "Guide"],
            "coverImage": media_url,
            "status": "draft",
            "content": "## Intro\n\nThis is a **test** article.",
        },
    )
    assert created.status_code == 201
    post = created.json()["post"]
    post_id = post["id"]
    slug = post["slug"]
    assert slug == "my-custom-vector-workflow"

    assert isolated_blog_client.get(f"/api/blog/posts/{slug}").status_code == 404

    # Publish post via update
    updated = isolated_blog_client.put(
        f"/api/admin/blog/posts/{post_id}",
        headers=headers,
        json={"status": "published", "title": "My Custom Vector Workflow Updated"},
    )
    assert updated.status_code == 200
    assert updated.json()["post"]["status"] == "published"

    pub_res = isolated_blog_client.get(f"/api/blog/posts/{slug}")
    assert pub_res.status_code == 200
    assert pub_res.json()["post"]["title"] == "My Custom Vector Workflow Updated"

    # Delete post
    deleted = isolated_blog_client.delete(f"/api/admin/blog/posts/{post_id}", headers=headers)
    assert deleted.status_code == 200
    assert isolated_blog_client.get(f"/api/blog/posts/{slug}").status_code == 404


def test_page_overrides_and_post_faqs(isolated_blog_client: TestClient) -> None:
    login = isolated_blog_client.post("/api/admin/login", json={"password": "test-secret-pass"})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['token']}"}

    # Unauthenticated PUT rejected
    assert isolated_blog_client.put("/api/admin/pages", json={"pageKey": "/"}).status_code == 401

    # Save human-written SEO override for /png-to-svg
    saved = isolated_blog_client.put(
        "/api/admin/pages",
        headers=headers,
        json={
            "pageKey": "/png-to-svg",
            "seoTitle": "PNG to SVG — Written By Haroon",
            "seoDescription": "Human-written description for PNG to SVG.",
            "h1": "Convert PNG to SVG Manually",
            "subtitle": "Handwritten subtitle.",
            "faqs": [
                {"q": "Custom Q1?", "a": "Custom A1."},
                {"q": "", "a": "Ignored empty question"},
            ],
        },
    )
    assert saved.status_code == 200
    ov = saved.json()["override"]
    assert ov["seoTitle"] == "PNG to SVG — Written By Haroon"
    assert ov["faqs"] == [{"q": "Custom Q1?", "a": "Custom A1."}]

    # Public fetch returns override
    pub = isolated_blog_client.get("/api/pages/override", params={"key": "/png-to-svg"})
    assert pub.status_code == 200
    assert pub.json()["override"]["h1"] == "Convert PNG to SVG Manually"

    # Reset back to default
    reset = isolated_blog_client.delete("/api/admin/pages", params={"key": "/png-to-svg"}, headers=headers)
    assert reset.status_code == 200
    assert reset.json()["existed"] is True
    assert isolated_blog_client.get("/api/pages/override", params={"key": "/png-to-svg"}).json()["override"] is None

    # Blog post with custom FAQs
    created = isolated_blog_client.post(
        "/api/admin/blog/posts",
        headers=headers,
        json={
            "title": "Human Written Guide",
            "content": "My own words.",
            "status": "published",
            "faqs": [{"q": "Does this have custom FAQ?", "a": "Yes!"}],
        },
    )
    assert created.status_code == 201
    assert created.json()["post"]["faqs"] == [{"q": "Does this have custom FAQ?", "a": "Yes!"}]
