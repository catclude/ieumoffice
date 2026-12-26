/** Isolated Windows installer: no upstream PATH hooks, file associations or update feed. */
module.exports = {
  appId: 'io.github.catclude.office-mcp',
  productName: 'Catclude Office MCP',
  electronVersion: require('electron/package.json').version,
  extraMetadata: { name: 'catclude-office-mcp' },
  directories: { output: 'release/catclude' },
  win: {
    icon: 'build/md.ico',
    target: [{ target: 'nsis', arch: ['x64'] }],
    signAndEditExecutable: false,
    fileAssociations: [],
  },
  nsis: {
    installerIcon: 'build/md.ico',
    uninstallerIcon: 'build/md.ico',
    include: 'build/installer-fork.nsh',
    oneClick: false,
    perMachine: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: true,
    runAfterFinish: false,
    shortcutName: 'Catclude Office MCP',
    artifactName: 'Catclude-Office-MCP-Setup-${version}-x64.${ext}',
    license: '../../LICENSE',
  },
  publish: null,
  afterAllArtifactBuild: undefined,
}
