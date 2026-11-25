module.exports = {
    presets: [
        ['@babel/preset-env', {targets: {chrome: 94, safari: 16, edge: 94}, modules: false}],
        ['@babel/preset-react', {runtime: 'classic'}],
        '@babel/preset-typescript',
    ],
};
