# Web-only Mattermost plugin: there is no server part, so this only builds the webapp and packs it.

.PHONY: all dist webapp check-types test clean

all: check-types test dist

webapp/node_modules: webapp/package.json webapp/package-lock.json
	cd webapp && npm ci
	touch $@

webapp: webapp/node_modules
	cd webapp && npm run build

## Builds dist/<id>-<version>.tar.gz, ready to upload in System Console > Plugins > Plugin Management.
dist: webapp
	node build/bundle.mjs

check-types: webapp/node_modules
	cd webapp && npm run check-types

## Checks the format checker against a recorded fixture.
test:
	node --test test/*.test.mjs

clean:
	rm -rf dist webapp/dist
