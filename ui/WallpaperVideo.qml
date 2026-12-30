// Loaded separately so a missing multimedia plugin cannot disable Homebar.
import QtQuick 2.6
import QtMultimedia 5.5

Video {
    readonly property bool failed: error !== MediaPlayer.NoError
    visible: !failed && playbackState === MediaPlayer.PlayingState
    muted: true
    volume: 0
    loops: MediaPlayer.Infinite
    fillMode: VideoOutput.PreserveAspectCrop
    autoPlay: true
    Component.onDestruction: stop()
}
