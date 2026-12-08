const path = require('path');

module.exports = (_env, argv) => {
  const isProd = argv.mode === 'production';
  return {
    entry: './src/main.tsx',
    output: {
      path: path.resolve(__dirname, 'docs'),
      filename: 'dist.js',
    },
    resolve: {
      extensions: ['.tsx', '.ts', '.js', '.jsx'],
    },
    devtool: isProd ? false : 'eval-cheap-module-source-map',
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: 'ts-loader',
          exclude: /node_modules/,
        },
        {
          test: /\.scss$/,
          use: ['style-loader', 'css-loader', 'sass-loader'],
        },
      ],
    },
    optimization: {
      minimize: isProd,
    },
  };
};
