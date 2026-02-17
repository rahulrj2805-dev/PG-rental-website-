const twilio = require("twilio");

const OTP_EXPIRY_SECONDS = 5 * 60;

const normalizeCountryCode = (value) => {
  const raw = String(value || "+91").trim();
  return raw.startsWith("+") ? raw : `+${raw}`;
};

const getPhoneE164 = (mobile) => {
  const countryCode = normalizeCountryCode(process.env.OTP_COUNTRY_CODE);
  const digits = String(mobile || "").replace(/\D/g, "");
  return `${countryCode}${digits}`;
};

const isTwilioVerifyEnabled = () => {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_VERIFY_SERVICE_SID
  );
};

const getTwilioClient = () => {
  return twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
};

const sendOtpViaTwilio = async (mobile) => {
  const client = getTwilioClient();
  const to = getPhoneE164(mobile);
  await client.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verifications.create({ to, channel: "sms" });

  return {
    message: "OTP sent successfully.",
    expiresInSeconds: OTP_EXPIRY_SECONDS
  };
};

const verifyOtpViaTwilio = async (mobile, otp) => {
  const client = getTwilioClient();
  const to = getPhoneE164(mobile);
  const result = await client.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verificationChecks.create({ to, code: String(otp).trim() });

  return result.status === "approved";
};

module.exports = {
  isTwilioVerifyEnabled,
  sendOtpViaTwilio,
  verifyOtpViaTwilio
};
