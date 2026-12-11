# Crypto

1. Only `shared/crypto` touches keys.
2. Never log plaintext, keys or passphrases.
3. Always pass associated data.
4. Use a new random nonce for each encryption.
5. Never put secrets in `VITE_*` variables.
