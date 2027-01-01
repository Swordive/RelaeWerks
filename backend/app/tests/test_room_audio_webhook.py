from app.services.room_logic import is_recordable_track, parse_event


def _published(**track):
    return parse_event({"event": "track_published", "participant": {"identity": "u"}, "track": {"sid": "TR_1", **track}})


def test_microphone_without_type_field_is_recorded():
    assert is_recordable_track(_published(source="MICROPHONE"))


def test_camera_and_screen_sound_are_not_recorded():
    assert not is_recordable_track(_published(type="VIDEO", source="CAMERA"))
    assert not is_recordable_track(_published(source="SCREEN_SHARE_AUDIO"))
