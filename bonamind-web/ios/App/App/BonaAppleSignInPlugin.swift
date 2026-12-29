import AuthenticationServices
import Capacitor
import CryptoKit
import Foundation

/// BonaAppleSignIn — Apple's own sign-in sheet.
///
/// signIn() resolves with Apple's identity token and the nonce it was made
/// for; src/lib/appleSignIn.ts trades both for a Supabase session. Apple gets
/// only the nonce's hash, so a stolen token can't be used without the nonce.
/// The name comes back the first time a person signs in, and never again.
///
/// Needs the Sign in with Apple entitlement (App.entitlements), which only a
/// build signed by a paid Apple Developer team can carry. Without it Apple
/// answers with an error, so the button stays hidden unless VITE_APPLE_SIGN_IN
/// is set.
@objc(BonaAppleSignInPlugin)
public class BonaAppleSignInPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BonaAppleSignInPlugin"
    public let jsName = "BonaAppleSignIn"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise)
    ]

    private var pendingCall: CAPPluginCall?
    private var pendingNonce = ""

    @objc func signIn(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pendingCall == nil else {
                call.reject("Apple sign-in is already open", "busy")
                return
            }
            // Swift's default generator is cryptographically secure.
            let nonce = (0..<32).map { _ in String(format: "%02x", UInt8.random(in: 0...255)) }.joined()
            self.pendingCall = call
            self.pendingNonce = nonce

            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            request.nonce = Self.sha256(nonce)

            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    private static func sha256(_ text: String) -> String {
        SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    private func finish() -> (call: CAPPluginCall, nonce: String)? {
        guard let call = pendingCall else { return nil }
        let nonce = pendingNonce
        pendingCall = nil
        pendingNonce = ""
        return (call, nonce)
    }
}

extension BonaAppleSignInPlugin: ASAuthorizationControllerDelegate {
    public func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithAuthorization authorization: ASAuthorization
    ) {
        guard let (call, nonce) = finish() else { return }
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let token = String(data: tokenData, encoding: .utf8) else {
            call.reject("Apple didn't return a sign-in token", "failed")
            return
        }
        call.resolve([
            "identityToken": token,
            "nonce": nonce,
            "givenName": credential.fullName?.givenName ?? "",
            "familyName": credential.fullName?.familyName ?? ""
        ])
    }

    public func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithError error: Error
    ) {
        guard let (call, _) = finish() else { return }
        if (error as? ASAuthorizationError)?.code == .canceled {
            call.reject("The sheet was closed", "canceled")
        } else {
            call.reject("Apple sign-in failed. Please try again.", "failed", error)
        }
    }
}

extension BonaAppleSignInPlugin: ASAuthorizationControllerPresentationContextProviding {
    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}
