#!/usr/bin/env bash
# One-time helper for the Owner (docs/design/TETO_IOS-TESTFLIGHT_SETUP.md): create the Apple Distribution certificate's
# private key + CSR, then package the certificate Apple issues into a .p12 for the GitHub secret
# IOS_DIST_CERT_P12_BASE64. Works with plain OpenSSL (macOS, Linux, WSL); no Mac Keychain needed.
#
# Everything is written to the directory given (default: ./ios-signing, created with mode 700). Keep that directory
# OUT of the repository and delete it (or move it to a password manager / encrypted storage) when done: the private
# key inside is what signs the app.
#
#   bash scripts/ios/make-distribution-p12.sh csr  [dir]             # 1) creates dist.key + dist.csr
#   bash scripts/ios/make-distribution-p12.sh p12  [dir] <cert.cer>  # 2) after Apple issues distribution.cer
#
# Step 2 asks for an export password (that becomes IOS_DIST_CERT_PASSWORD) and writes dist.p12 and dist.p12.base64.
# The .p12 uses the legacy PKCS#12 algorithms (`-legacy` on OpenSSL 3): macOS `security import`, which the CI uses,
# does not read the OpenSSL 3 default (AES-256 / PBKDF2) reliably.
set -euo pipefail

cmd="${1:-}"
dir="${2:-./ios-signing}"

case "$cmd" in
  csr)
    mkdir -p "$dir" && chmod 700 "$dir"
    if [ -e "$dir/dist.key" ]; then echo "refusing to overwrite $dir/dist.key" >&2; exit 1; fi
    (umask 077 && openssl genrsa -out "$dir/dist.key" 2048)
    openssl req -new -key "$dir/dist.key" -out "$dir/dist.csr" -subj "/CN=Tecchan Pizza Distribution/C=JP"
    echo "Created $dir/dist.key (private, keep secret) and $dir/dist.csr."
    echo "Next: developer.apple.com > Certificates > + > Apple Distribution > upload dist.csr > download the .cer."
    ;;
  p12)
    cer="${3:-}"
    [ -n "$cer" ] && [ -f "$cer" ] || { echo "usage: $0 p12 [dir] <distribution.cer>" >&2; exit 2; }
    [ -f "$dir/dist.key" ] || { echo "$dir/dist.key not found: run '$0 csr $dir' first" >&2; exit 1; }
    # Apple's download is DER; accept PEM too.
    if openssl x509 -inform DER -in "$cer" -noout 2>/dev/null; then form=DER; else form=PEM; fi
    openssl x509 -inform "$form" -in "$cer" -out "$dir/dist.pem"
    # The certificate must belong to this key.
    if [ "$(openssl x509 -in "$dir/dist.pem" -noout -pubkey | openssl sha256)" != "$(openssl pkey -in "$dir/dist.key" -pubout | openssl sha256)" ]; then
      echo "the certificate does not match $dir/dist.key (was it made from a different CSR?)" >&2; exit 1
    fi
    legacy=()
    if [[ "$(openssl version)" == "OpenSSL 3"* ]]; then legacy=(-legacy); fi
    (umask 077 && openssl pkcs12 -export "${legacy[@]}" -inkey "$dir/dist.key" -in "$dir/dist.pem" \
      -name "Apple Distribution" -out "$dir/dist.p12")
    (umask 077 && base64 < "$dir/dist.p12" | tr -d '\n' > "$dir/dist.p12.base64")
    openssl x509 -in "$dir/dist.pem" -noout -subject -enddate
    echo "Created $dir/dist.p12 and $dir/dist.p12.base64."
    echo "GitHub secret IOS_DIST_CERT_P12_BASE64 = contents of dist.p12.base64; IOS_DIST_CERT_PASSWORD = the password you just typed."
    ;;
  *)
    sed -n '2,14p' "$0"
    exit 2
    ;;
esac
