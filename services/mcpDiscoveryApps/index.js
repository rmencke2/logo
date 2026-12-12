'use strict';

const {
  UI_EXTENSION_ID,
  RESOURCE_MIME_TYPE,
  WORKBENCH_URI,
} = require('./constants');
const { listUiResources, readUiResource } = require('./resources');
const { workbenchToolMeta, READ_ONLY_ANNOTATIONS } = require('./toolMeta');

function serverUiCapabilities() {
  return {
    tools: {},
    resources: {},
    extensions: {
      [UI_EXTENSION_ID]: {
        mimeTypes: [RESOURCE_MIME_TYPE],
      },
    },
  };
}

module.exports = {
  UI_EXTENSION_ID,
  RESOURCE_MIME_TYPE,
  WORKBENCH_URI,
  listUiResources,
  readUiResource,
  workbenchToolMeta,
  READ_ONLY_ANNOTATIONS,
  serverUiCapabilities,
};
