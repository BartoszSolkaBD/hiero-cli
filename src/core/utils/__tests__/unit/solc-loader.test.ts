import { EventEmitter } from 'events';

jest.mock('solc', () => {
  const loadRemoteVersion = jest.fn();
  return {
    __esModule: true,
    default: {
      loadRemoteVersion,
    },
  };
});

jest.mock('https', () => {
  const get = jest.fn();
  return {
    __esModule: true,
    default: {
      get,
    },
  };
});

function mockReleaseList(
  mockHttpsGet: jest.Mock,
  releaseList: {
  releases: Record<string, string>;
  latestRelease: string;
},
) {
  mockHttpsGet.mockImplementation((_url, callback) => {
    const response = new EventEmitter() as EventEmitter & {
      statusCode?: number;
    };
    response.statusCode = 200;
    callback(response);
    process.nextTick(() => {
      response.emit('data', JSON.stringify(releaseList));
      response.emit('end');
    });
    return { on: jest.fn() };
  });
}

async function loadSolcVersionFresh() {
  jest.resetModules();
  const [{ default: solcModule }, { default: httpsModule }, { loadSolcVersion }] =
    await Promise.all([
      import('solc'),
      import('https'),
      import('@/core/utils/solc-loader'),
    ]);

  return {
    loadSolcVersion,
    solcModule,
    mockLoadRemoteVersion: solcModule.loadRemoteVersion as jest.Mock,
    mockHttpsGet: httpsModule.get as jest.Mock,
  };
}

describe('loadSolcVersion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the installed solc when no version or pragma is provided', async () => {
    const { loadSolcVersion, solcModule, mockLoadRemoteVersion, mockHttpsGet } =
      await loadSolcVersionFresh();

    const result = await loadSolcVersion({});

    expect(result).toBe(solcModule);
    expect(mockLoadRemoteVersion).not.toHaveBeenCalled();
    expect(mockHttpsGet).not.toHaveBeenCalled();
  });

  it('resolves pragma range to the newest matching release', async () => {
    const { loadSolcVersion, mockLoadRemoteVersion, mockHttpsGet } =
      await loadSolcVersionFresh();
    const releaseList = {
      latestRelease: '0.8.23',
      releases: {
        '0.8.20': 'soljson-v0.8.20+commit.12345678.js',
        '0.8.23': 'soljson-v0.8.23+commit.abcdef12.js',
      },
    };

    mockReleaseList(mockHttpsGet, releaseList);
    mockLoadRemoteVersion.mockImplementation((version, callback) => {
      (callback as (err: Error | null, solcSpecific: unknown) => void)(
        null,
        { version },
      );
    });

    const result = await loadSolcVersion({
      contractContent: 'pragma solidity ^0.8.0; contract Foo {}',
    });

    expect(mockLoadRemoteVersion).toHaveBeenCalledTimes(1);
    const [requestedVersion] = mockLoadRemoteVersion.mock.calls[0];
    expect(requestedVersion).toBe('v0.8.23+commit.abcdef12');
    expect(result).toEqual({ version: 'v0.8.23+commit.abcdef12' });
  });

  it('uses cached compiler versions for repeated requests', async () => {
    const { loadSolcVersion, mockLoadRemoteVersion, mockHttpsGet } =
      await loadSolcVersionFresh();
    const releaseList = {
      latestRelease: '0.8.23',
      releases: {
        '0.8.23': 'soljson-v0.8.23+commit.abcdef12.js',
      },
    };

    mockReleaseList(mockHttpsGet, releaseList);
    mockLoadRemoteVersion.mockImplementation((version, callback) => {
      (callback as (err: Error | null, solcSpecific: unknown) => void)(
        null,
        { version },
      );
    });

    const request = { version: '^0.8.0' };
    await loadSolcVersion(request);
    await loadSolcVersion(request);

    expect(mockLoadRemoteVersion).toHaveBeenCalledTimes(1);
  });
});
