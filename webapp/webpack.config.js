const path = require('path');

const PLUGIN_ID = require('../plugin.json').id;

module.exports = {
    entry: './src/index.tsx',
    resolve: {
        extensions: ['.ts', '.tsx', '.js'],
    },
    module: {
        rules: [{
            test: /\.(js|ts|tsx)$/,
            exclude: /node_modules/,
            use: {loader: 'babel-loader', options: {cacheDirectory: true}},
        }],
    },

    // The Mattermost webapp provides these to plugins as globals, so they are not bundled.
    externals: {
        react: 'React',
        'react-dom': 'ReactDOM',
    },
    output: {
        devtoolNamespace: PLUGIN_ID,
        path: path.join(__dirname, 'dist'),
        publicPath: '/',
        filename: 'main.js',
    },
    performance: {hints: false},
    devtool: false,
};
