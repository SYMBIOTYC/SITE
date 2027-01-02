import {
  BROWSER_SESSION_API_URL,
  BrowserSessionError,
  createBrowserSessionClient,
} from "./browser-session-client.mjs";
import {
  getCurrentLocale,
  i18nReady,
  translateText,
} from "./i18n.mjs";

const messages = {
  loginHint: "Finish the Cloudflare Access sign-in in the new tab, return here, and choose Verify sign-in.",
  checking: "Checking Cloudflare Access…",
  verified: "Access verified. You can submit a session request.",
  authenticationRequired: "Could not verify sign-in. Open the Access link, complete sign-in, then retry.",
  notPermitted: "This account is not permitted to use the private beta.",
  requesting: "Requesting a session…",
  creationDisabled: "Session creation is still disabled. No session was created.",
  userLimit: "You have reached the active-session limit.",
  rateLimited: "Too many requests. Wait before trying again.",
  queueFull: "The session queue is full. Try again later.",
  brokerResponse: "The session service returned an invalid response.",
  unavailable: "Could not reach the session service. Check your connection and try again.",
  accepted: "Session request accepted. The desktop is not connected yet.",
};

function translate(key) {
  return translateText(messages[key] || key, getCurrentLocale());
}

function initializePanel() {
  const panel = document.querySelector("#browser-session-access");
  if (!panel) return;

  const loginLink = panel.querySelector("#browser-session-login");
  const verifyButton = panel.querySelector("#browser-session-verify");
  const createButton = panel.querySelector("#browser-session-create");
  const ttlSelect = panel.querySelector("#browser-session-ttl");
  const status = panel.querySelector("#browser-session-status");
  const result = panel.querySelector("#browser-session-result");
  const resultExpiry = panel.querySelector("#browser-session-expires");
  if (!loginLink || !verifyButton || !createButton || !ttlSelect || !status || !result || !resultExpiry) return;

  const client = createBrowserSessionClient();
  let authenticated = false;
  let creationDisabled = false;

  function setStatus(key, state = "info") {
    status.textContent = translate(key);
    status.dataset.state = state;
  }

  function showBrokerError(error) {
    if (!(error instanceof BrowserSessionError)) return "unavailable";
    switch (error.code) {
      case "authentication_required":
      case "invalid_access_identity":
        authenticated = false;
        createButton.disabled = true;
        return error.code === "invalid_access_identity" ? "notPermitted" : "authenticationRequired";
      case "session_creation_disabled":
        creationDisabled = true;
        createButton.disabled = true;
        return "creationDisabled";
      case "user_session_limit":
        return "userLimit";
      case "rate_limited":
        return "rateLimited";
      case "queue_full":
        return "queueFull";
      case "invalid_broker_response":
      case "session_admission_unconfigured":
        return "brokerResponse";
      default:
        return "unavailable";
    }
  }

  loginLink.href = BROWSER_SESSION_API_URL;
  loginLink.addEventListener("click", () => setStatus("loginHint"));

  verifyButton.addEventListener("click", async () => {
    verifyButton.disabled = true;
    setStatus("checking");
    try {
      await client.checkAccess();
      authenticated = true;
      createButton.disabled = creationDisabled;
      setStatus("verified", "success");
    } catch (error) {
      authenticated = false;
      createButton.disabled = true;
      setStatus(showBrokerError(error), "error");
    } finally {
      verifyButton.disabled = false;
    }
  });

  createButton.addEventListener("click", async () => {
    if (!authenticated || creationDisabled || createButton.disabled) return;
    createButton.disabled = true;
    verifyButton.disabled = true;
    ttlSelect.disabled = true;
    result.hidden = true;
    setStatus("requesting");
    try {
      const { session } = await client.createSession({
        ttlSeconds: Number(ttlSelect.value),
      });
      const expiryDate = new Date(session.expiresAt);
      resultExpiry.dateTime = expiryDate.toISOString();
      resultExpiry.textContent = new Intl.DateTimeFormat(getCurrentLocale(), {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(expiryDate);
      result.hidden = false;
      setStatus("accepted", "success");
    } catch (error) {
      const message = showBrokerError(error);
      setStatus(message, "error");
    } finally {
      verifyButton.disabled = false;
      ttlSelect.disabled = false;
      createButton.disabled = !authenticated || creationDisabled;
    }
  });
}

await i18nReady;
initializePanel();
