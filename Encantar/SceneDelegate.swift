import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var didSyncInitialOrientation = false

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }

        // Size the window from the actual scene, not UIScreen. On iPadOS 26 a
        // full-screen-sized window inside a smaller scene gets scaled and looks
        // like the app is not filling the display.
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = WebViewController()
        window.backgroundColor = .black
        window.makeKeyAndVisible()
        self.window = window
    }

    func sceneWillEnterForeground(_ scene: UIScene) {
        LocalServer.shared.start()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        LocalServer.shared.start()
        guard !didSyncInitialOrientation, let windowScene = scene as? UIWindowScene else { return }
        didSyncInitialOrientation = true
        // iPadOS 26 can restore the previous (landscape) window shape even when
        // the iPad is held in portrait. Ask the scene to match the screen once.
        syncSceneToScreenOrientation(windowScene)
    }

    private func syncSceneToScreenOrientation(_ windowScene: UIWindowScene) {
        guard #available(iOS 16.0, *) else { return }
        let size = windowScene.screen.bounds.size
        guard size.width > 0, size.height > 0 else { return }
        let mask: UIInterfaceOrientationMask = size.height >= size.width ? .portrait : .landscape
        windowScene.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
    }
}
