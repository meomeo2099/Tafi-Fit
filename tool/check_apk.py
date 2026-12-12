"""Reject accidental packaging of the old embedded browser and assets."""
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None
    prefix='assets/flutter_assets/'
    assert len(json.loads(z.read(prefix+'assets/moves.json')))==112
    for abi in ('arm64-v8a','armeabi-v7a','x86_64'):
        assert f'lib/{abi}/libapp.so' in z.namelist()
    for n in z.namelist():
        assert not n.startswith(prefix) or not n.endswith(('.js','.mjs','.wasm','.html','.task')),n
        if n.endswith('.dex'):
            assert b'inappwebview' not in z.read(n).lower()
    print('Verified Flutter AOT, 3 ABIs, native catalog, no legacy WebView plugin or scripts')
