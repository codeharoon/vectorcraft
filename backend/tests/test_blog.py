from __future__ import annotations

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import blog_store
from app.main import app


@pytest.fixture()
def isolated_blog_client(tmp_path, monkeypatch):
    data_dir = tmp_path / "blog_data"
    monkeypatch.setattr(blog_store, "DATA_DIR", data_dir)
    monkeypatch.setattr(blog_store, "DB_PATH", data_dir / "blog.db")
    monkeypatch.setattr(blog_store, "UPLOADS_DIR", data_dir / "uploads")
    monkeypatch.setenv("ADMIN_PASSWORD", "test-secret-pass")
    return TestClient(app)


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
