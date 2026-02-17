import { useState } from "react";
import { Link } from "react-router-dom";
import { authorizedFetch, getStoredUser } from "../utils/apiClient";

const SUPPORT_PHONE_LABEL = "+91 124 620 1611";
const SUPPORT_PHONE_DIAL = "+911246201611";
const SUPPORT_EMAIL = "support@stayspace.in";
const HISTORY_KEY = "stayspace_support_recent";

const CATEGORY_OPTIONS = [
  { value: "booking", label: "Booking Issue" },
  { value: "payment", label: "Payment Issue" },
  { value: "owner-listing", label: "Owner Listing Issue" },
  { value: "technical", label: "Technical Support" },
  { value: "other", label: "Other" }
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" }
];

const readRecentTickets = () => {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseApiResponse = async (response) => {
  const raw = await response.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
};

const normalizeMobile = (value) => String(value || "").replace(/\D/g, "");

const SupportPage = () => {
  const storedUser = getStoredUser();
  const [form, setForm] = useState({
    name: storedUser?.name || "",
    mobile: storedUser?.mobile || "",
    email: storedUser?.email || "",
    category: "booking",
    priority: "medium",
    bookingCode: "",
    message: ""
  });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [ticket, setTicket] = useState(null);
  const [recentTickets, setRecentTickets] = useState(readRecentTickets);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const validateForm = () => {
    const mobile = normalizeMobile(form.mobile);

    if (!form.name.trim()) {
      return "Please enter your full name.";
    }

    if (mobile.length !== 10) {
      return "Please enter a valid 10-digit mobile number.";
    }

    if (!form.message.trim() || form.message.trim().length < 12) {
      return "Please describe the issue in at least 12 characters.";
    }

    return "";
  };

  const submitSupportTicket = async (event) => {
    event.preventDefault();

    const validationMessage = validateForm();
    if (validationMessage) {
      setStatus({ type: "error", text: validationMessage });
      return;
    }

    setSubmitting(true);
    setStatus({ type: "", text: "" });

    try {
      const payload = {
        name: form.name.trim(),
        mobile: normalizeMobile(form.mobile),
        email: form.email.trim(),
        category: form.category,
        priority: form.priority,
        bookingCode: form.bookingCode.trim(),
        message: form.message.trim()
      };

      const response = await authorizedFetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await parseApiResponse(response);
      if (!response.ok) {
        throw new Error(data.message || "Unable to raise support ticket right now.");
      }

      setTicket(data);
      setStatus({
        type: "success",
        text: `Ticket created successfully. Ticket ID: ${data.ticketId || "Generated"}`
      });

      setForm((prev) => ({
        ...prev,
        bookingCode: "",
        message: "",
        priority: "medium"
      }));

      setRecentTickets((prev) => {
        const entry = {
          ticketId: data.ticketId || `STSP-${Date.now()}`,
          category: data.category || payload.category,
          priority: data.priority || payload.priority,
          status: data.status || "open",
          createdAt: data.createdAt || new Date().toISOString()
        };
        const next = [entry, ...prev.filter((item) => item.ticketId !== entry.ticketId)].slice(0, 6);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
    } catch (error) {
      setStatus({
        type: "error",
        text: error.message || "Support request failed. Please try again."
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="support-page">
      <div className="support-layout">
        <aside className="support-aside-card">
          <p className="profile-eyebrow">24x7 Assistance</p>
          <h2>Talk to StaySpace support instantly</h2>
          <p className="support-side-copy">
            For urgent booking, payment, or check-in issues, use quick contact options below.
          </p>

          <div className="support-quick-actions">
            <a href={`tel:${SUPPORT_PHONE_DIAL}`}>Call {SUPPORT_PHONE_LABEL}</a>
            <a href={`https://wa.me/${SUPPORT_PHONE_DIAL.replace("+", "")}`} target="_blank" rel="noreferrer">
              WhatsApp Support
            </a>
            <a href={`mailto:${SUPPORT_EMAIL}?subject=StaySpace%20Support%20Request`}>
              Email {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="support-service-status">
            <p>Live Support Window</p>
            <strong>24x7 | Avg response under 15 mins</strong>
          </div>

          <Link className="profile-link" to="/">
            Back to Home
          </Link>
        </aside>

        <div className="support-main-card">
          <p className="profile-eyebrow">Support Ticket</p>
          <h1>Raise a ticket in under 1 minute</h1>
          <p className="support-subtitle">
            Submit details once. Our team will contact you on your registered mobile number.
          </p>

          {status.text && (
            <p className={`login-message ${status.type === "error" ? "error" : "success"}`}>
              {status.text}
            </p>
          )}

          <form className="support-form" onSubmit={submitSupportTicket}>
            <label>
              Full Name
              <input
                type="text"
                value={form.name}
                onChange={(event) => setField("name", event.target.value)}
                placeholder="Your full name"
                required
              />
            </label>

            <label>
              Mobile Number
              <input
                type="tel"
                value={form.mobile}
                onChange={(event) => setField("mobile", event.target.value)}
                placeholder="10-digit mobile number"
                required
              />
            </label>

            <label>
              Email (optional)
              <input
                type="email"
                value={form.email}
                onChange={(event) => setField("email", event.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label>
              Category
              <select value={form.category} onChange={(event) => setField("category", event.target.value)}>
                {CATEGORY_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Priority
              <select value={form.priority} onChange={(event) => setField("priority", event.target.value)}>
                {PRIORITY_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Booking Code (optional)
              <input
                type="text"
                value={form.bookingCode}
                onChange={(event) => setField("bookingCode", event.target.value)}
                placeholder="Example: SS-123456-7890"
              />
            </label>

            <label className="support-full-width">
              Issue Details
              <textarea
                value={form.message}
                onChange={(event) => setField("message", event.target.value)}
                placeholder="Please explain your issue clearly"
                required
              />
            </label>

            <button type="submit" className="support-submit-btn support-full-width" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Support Ticket"}
            </button>
          </form>

          {ticket?.ticketId && (
            <div className="support-ticket-box">
              <p>Ticket ID</p>
              <strong>{ticket.ticketId}</strong>
              <span>Status: {(ticket.status || "open").toUpperCase()}</span>
            </div>
          )}

          {recentTickets.length > 0 && (
            <div className="support-history">
              <h3>Recent Tickets</h3>
              {recentTickets.map((item) => (
                <article key={item.ticketId}>
                  <p>{item.ticketId}</p>
                  <span>
                    {item.category} | {item.priority} | {new Date(item.createdAt).toLocaleString()}
                  </span>
                </article>
              ))}
            </div>
          )}

          <div className="support-faq">
            <h3>Quick FAQs</h3>
            <details>
              <summary>How fast will I get a response?</summary>
              <p>Urgent issues are picked first. Average first response is under 15 minutes.</p>
            </details>
            <details>
              <summary>Can I raise ticket without login?</summary>
              <p>Yes. Login is optional for support. Just provide correct mobile number and issue details.</p>
            </details>
            <details>
              <summary>How to track my support ticket?</summary>
              <p>
                Save your ticket ID shown after submission. You can share it on call/WhatsApp for faster follow-up.
              </p>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SupportPage;
