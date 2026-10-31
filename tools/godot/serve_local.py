"""Serve only the exported prototype; certificates must live outside its directory."""
import argparse
import functools
import http.server
import ssl
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', default='godot/build/web')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=3180)
    parser.add_argument('--cert')
    parser.add_argument('--key')
    args = parser.parse_args()
    directory = Path(args.directory).resolve(strict=True)
    if not (directory / 'index.html').is_file():
        parser.error('Directory must contain an exported index.html')
    if bool(args.cert) != bool(args.key):
        parser.error('--cert and --key must be supplied together')
    for value in [args.cert, args.key]:
        if value and Path(value).resolve().is_relative_to(directory):
            parser.error('TLS material must be outside the served directory')
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
    server = http.server.ThreadingHTTPServer((args.host, args.port), handler)
    if args.cert:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(args.cert, args.key)
        server.socket = context.wrap_socket(server.socket, server_side=True)
    print(f'Local prototype: {"https" if args.cert else "http"}://{args.host}:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__ == '__main__':
    main()
