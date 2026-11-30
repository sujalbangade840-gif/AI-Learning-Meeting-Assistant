# Contributing to AI Learning & Meeting Assistant

Thank you for your interest in contributing to the **AI Learning & Meeting Assistant**! We welcome bug reports, documentation updates, security improvements, and code contributions.

## Code of Conduct
We are committed to providing a welcoming, inclusive, and harassment-free environment for everyone. Please be respectful and constructive in all interactions.

## How to Contribute

### 1. Reporting Issues
- Check the issue tracker before opening a new issue to avoid duplicates.
- Provide a clear and descriptive title.
- Include steps to reproduce the issue, expected behavior, actual behavior, and system environment details (OS, GPU model, Python version, Node version).

### 2. Suggesting Enhancements
- Explain the motivation behind the suggestion.
- Describe how the feature fits within the project's core mission: *"Record Anything. Understand Everything."*

### 3. Submitting Pull Requests
1. Fork the repository and create a descriptive branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Set up your local development environment as detailed in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
3. Ensure all code conforms to the project's architectural principles:
   - **Privacy First**: Never introduce external cloud tracking or unauthorized data exfiltration.
   - **Unified Architecture**: All media modalities must use the unified intelligence engine.
   - **Security Conscious**: Follow OWASP best practices, parameterized SQL, and input validation.
4. Run the full test suite before committing:
   ```bash
   cd backend
   python -m pytest tests/ -v
   cd ../frontend
   npm run build
   ```
5. Submit the pull request with a detailed description of your changes and test verification results.

## Security Disclosures
If you discover a security vulnerability, please follow our disclosure policy in [docs/SECURITY.md](docs/SECURITY.md) instead of creating a public issue.
