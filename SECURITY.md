# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in this repository (e.g., in build scripts, CI workflows, or site deployment), please report it responsibly.

**Do not open a public issue.**

Email **security@all-ai-network.org** with:
- A description of the vulnerability
- Steps to reproduce
- Potential impact

We reply within two business days. Our full vulnerability disclosure policy, including safe harbor for good-faith research, is at [all-ai-network.org/security](https://all-ai-network.org/security), and our contact details are also published at [all-ai-network.org/.well-known/security.txt](https://all-ai-network.org/.well-known/security.txt).

## Scope

This is a content repository. The primary security concerns are:
- **Build script integrity** — scripts that generate `manifest.json` and `tree.json`
- **CI/CD pipeline security** — GitHub Actions workflows that deploy to GitHub Pages
- **Content injection** — malicious content that could be rendered as executable code on hub websites

For vulnerabilities related to the hub website template, please report to the respective repository:
- Hub template: [ALL-Applied-AI-Network/aain-hub-template](https://github.com/ALL-Applied-AI-Network/aain-hub-template/security)

## Supported Versions

Only the latest version deployed to GitHub Pages is actively maintained.
