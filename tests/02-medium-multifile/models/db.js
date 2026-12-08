
const AWS_SECRET_KEY = "AKIAIOSFODNN7EXAMPLE"; // Hardcoded Secret (CWE-798)
module.exports = {
  check: (u, p) => true,
  transfer: (a, t) => true
};