"""
Backend tests for NEW Nikkah Connect features:
- Premium plans, Stripe checkout, Mobile Money checkout + confirmation
- AI Verification endpoint
- Counselors listing + booking

Base URL is derived from frontend/.env EXPO_PUBLIC_BACKEND_URL (public preview URL).
"""
import os
import pytest
import requests

BASE_URL = "https://islamic-dating-2.preview.emergentagent.com/api"

USER1 = {"email": "aisha.rahman@example.com", "password": "SecurePass123!"}
USER2 = {"email": "omar.hassan@example.com", "password": "SecurePass456!"}


# ---------------------- Fixtures ----------------------

@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def auth_token(api):
    r = api.post(f"{BASE_URL}/auth/login", json=USER1, timeout=30)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data, f"No token in response: {data}"
    return data["token"]


@pytest.fixture(scope="session")
def auth_headers(auth_token):
    return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}


# ---------------------- Premium: plans ----------------------

class TestPremiumPlans:
    def test_get_plans_public(self, api):
        r = api.get(f"{BASE_URL}/premium/plans", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "plans" in data
        plans = data["plans"]
        for key in ["monthly", "quarterly", "yearly"]:
            assert key in plans, f"Missing plan {key}"
            assert "price" in plans[key]
            assert "currency" in plans[key]
            assert "duration_days" in plans[key]
        # Verify specific prices from spec
        assert plans["monthly"]["price"] == 9.99
        assert plans["monthly"]["currency"] == "eur"
        assert plans["monthly"]["duration_days"] == 30
        assert plans["quarterly"]["price"] == 24.99
        assert plans["yearly"]["price"] == 79.99


# ---------------------- Premium: Stripe checkout ----------------------

class TestStripeCheckout:
    def test_checkout_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/premium/checkout-stripe",
                     json={"plan": "monthly"}, timeout=15)
        assert r.status_code in (401, 403), f"Should require auth, got {r.status_code}"

    def test_checkout_invalid_plan(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/premium/checkout-stripe",
                     json={"plan": "unknown"}, headers=auth_headers, timeout=30)
        assert r.status_code == 400, r.text

    def test_checkout_monthly_success(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/premium/checkout-stripe",
                     json={"plan": "monthly"}, headers=auth_headers, timeout=45)
        # Stripe test key: sk_test_emergent might not be valid real Stripe key.
        # We check that either we get a valid checkout_url/session_id OR a proper error
        if r.status_code == 200:
            data = r.json()
            assert "checkout_url" in data, f"missing checkout_url: {data}"
            assert "session_id" in data, f"missing session_id: {data}"
            assert data["checkout_url"].startswith("http")
            assert data["session_id"].startswith("cs_")
        else:
            # Report the actual error for diagnosis
            pytest.fail(f"Stripe checkout failed: {r.status_code} {r.text}")


# ---------------------- Premium: Mobile Money ----------------------

class TestMobileMoney:
    def test_mm_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/premium/checkout-mobile-money",
                     json={"plan": "monthly", "provider": "orange",
                           "phone_number": "+221771234567"}, timeout=15)
        assert r.status_code in (401, 403)

    def test_mm_invalid_provider(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/premium/checkout-mobile-money",
                     json={"plan": "monthly", "provider": "paypal",
                           "phone_number": "+221771234567"},
                     headers=auth_headers, timeout=30)
        assert r.status_code == 400, r.text

    def test_mm_invalid_plan(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/premium/checkout-mobile-money",
                     json={"plan": "lifetime", "provider": "orange",
                           "phone_number": "+221771234567"},
                     headers=auth_headers, timeout=30)
        assert r.status_code == 400, r.text

    def test_mm_full_flow_end_to_end(self, api, auth_headers):
        # Step 1 - create mobile money payment
        r = api.post(f"{BASE_URL}/premium/checkout-mobile-money",
                     json={"plan": "monthly", "provider": "orange",
                           "phone_number": "+221771234567"},
                     headers=auth_headers, timeout=30)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "payment_id" in data, f"Missing payment_id: {data}"
        assert data["provider"] == "orange"
        assert data["amount"] == 9.99
        assert data.get("mock_confirmation_code") == "1234"
        payment_id = data["payment_id"]

        # Step 2 - confirm with WRONG code, should fail
        r_bad = api.post(f"{BASE_URL}/premium/confirm-mobile-money/{payment_id}",
                         params={"code": "0000"}, headers=auth_headers, timeout=30)
        assert r_bad.status_code == 400, f"Should reject invalid code: {r_bad.text}"

        # Step 3 - confirm with valid code "1234"
        r_ok = api.post(f"{BASE_URL}/premium/confirm-mobile-money/{payment_id}",
                        params={"code": "1234"}, headers=auth_headers, timeout=30)
        assert r_ok.status_code == 200, r_ok.text
        ok = r_ok.json()
        assert "premium_until" in ok, f"missing premium_until: {ok}"
        assert "Premium" in ok.get("message", "") or "Paiement" in ok.get("message", "")

        # Step 4 - verify user is now premium via /auth/me
        me = api.get(f"{BASE_URL}/auth/me", headers=auth_headers, timeout=15)
        assert me.status_code == 200, me.text
        me_data = me.json()
        assert me_data.get("is_premium") is True, f"User not premium after payment: {me_data}"

    def test_mm_confirm_nonexistent_payment(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/premium/confirm-mobile-money/pay_nonexistent",
                     params={"code": "1234"}, headers=auth_headers, timeout=30)
        assert r.status_code == 404, r.text


# ---------------------- AI Verification ----------------------

class TestAIVerification:
    def test_ai_verify_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/verification/ai-verify",
                     data={"verification_photo": "base64photodata"}, timeout=30)
        assert r.status_code in (401, 403), f"Should require auth, got {r.status_code}"

    def test_ai_verify_success(self, auth_token):
        # Use multipart form (endpoint uses Form field)
        headers = {"Authorization": f"Bearer {auth_token}"}
        # verification_photo is a Form(str) field; send as multipart form
        files = {"verification_photo": (None, "base64_encoded_photo_placeholder")}
        r = requests.post(f"{BASE_URL}/verification/ai-verify",
                          headers=headers, files=files, timeout=90)
        assert r.status_code == 200, f"AI verify failed: {r.status_code} {r.text}"
        data = r.json()
        assert "verification_id" in data
        assert "analysis" in data
        assert "auto_approved" in data
        assert "status" in data
        assert data["status"] in ("approved", "pending_manual_review")


# ---------------------- Counselors ----------------------

class TestCounselors:
    def test_get_counselors_public(self, api):
        r = api.get(f"{BASE_URL}/counselors", timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "counselors" in data
        counselors = data["counselors"]
        assert isinstance(counselors, list)
        assert len(counselors) == 3, f"Expected 3 counselors, got {len(counselors)}"
        # Verify each counselor has required fields
        required = {"counselor_id", "name", "title", "specialties", "languages",
                    "rating", "sessions", "price_per_session", "photo", "bio"}
        for c in counselors:
            missing = required - set(c.keys())
            assert not missing, f"Counselor missing fields {missing}: {c}"
        ids = [c["counselor_id"] for c in counselors]
        assert set(ids) == {"counselor_1", "counselor_2", "counselor_3"}

    def test_book_counselor_success(self, api, auth_headers):
        # Booking endpoint uses query params (counselor_id, session_date)
        r = api.post(f"{BASE_URL}/counselors/book",
                     params={"counselor_id": "counselor_1",
                             "session_date": "2026-06-19T10:00:00"},
                     headers=auth_headers, timeout=30)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "booking_id" in data, f"Missing booking_id: {data}"
        assert data["booking_id"].startswith("booking_")
        assert "réserv" in data.get("message", "").lower() or "success" in data.get("message", "").lower()

    def test_book_counselor_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/counselors/book",
                     params={"counselor_id": "counselor_1",
                             "session_date": "2026-06-19T10:00:00"}, timeout=15)
        assert r.status_code in (401, 403)
