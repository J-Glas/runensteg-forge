// A credential-shaped literal inside a string: the secret rules must not be blinded by the
// string-literal guard. The value is synthetic and says so, which the commit-time scanner
// recognises; the analyzer under test does not get that hint.
const apiKey = "example-not-a-real-key-1234";
