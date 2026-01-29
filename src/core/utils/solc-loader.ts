import type { SolcCompiler } from '@/core/types/shared.types';

import https from 'https';
import semver from 'semver';
import solc from 'solc';

const SOLC_RELEASE_LIST_URL = 'https://binaries.soliditylang.org/bin/list.json';
const solcVersionCache = new Map<string, Promise<SolcCompiler>>();
let solcReleaseListPromise: Promise<SolcReleaseList> | null = null;

interface SolcReleaseList {
  releases: Record<string, string>;
  latestRelease: string;
}

export interface SolcVersionRequest {
  version?: string;
  contractContent?: string;
}

export async function loadSolcVersion(
  request: SolcVersionRequest,
): Promise<SolcCompiler> {
  const requestedVersion =
    request.version?.trim() ||
    extractSolidityVersionFromPragma(request.contractContent);

  if (!requestedVersion) {
    return solc as unknown as SolcCompiler;
  }

  const resolvedVersion = await resolveSolcVersion(requestedVersion);
  if (!solcVersionCache.has(resolvedVersion)) {
    const loadPromise = new Promise<SolcCompiler>((resolve, reject) => {
      solc.loadRemoteVersion(
        resolvedVersion,
        (err: Error | null, solcSpecific: unknown) => {
          if (err) {
            reject(
              new Error(
                `There was a problem with using Solidity compiler in version ${resolvedVersion}: ${err.message}`,
              ),
            );
            return;
          }
          resolve(solcSpecific as SolcCompiler);
        },
      );
    }).catch((error) => {
      solcVersionCache.delete(resolvedVersion);
      throw error;
    });

    solcVersionCache.set(resolvedVersion, loadPromise);
  }

  return solcVersionCache.get(resolvedVersion)!;
}

function extractSolidityVersionFromPragma(
  contractContent?: string,
): string | undefined {
  if (!contractContent) {
    return undefined;
  }
  const match = contractContent.match(/pragma\s+solidity\s+([^;]+);/i);
  return match?.[1].trim();
}

async function resolveSolcVersion(versionInput: string): Promise<string> {
  const normalizedVersion = versionInput.trim();
  if (isSolcBuildVersion(normalizedVersion)) {
    return normalizedVersion;
  }

  const releaseList = await getSolcReleaseList();
  const availableVersions = Object.keys(releaseList.releases).filter((ver) =>
    Boolean(semver.valid(ver)),
  );

  const exactVersion = semver.valid(normalizedVersion);
  if (exactVersion) {
    const release = releaseList.releases[exactVersion];
    if (!release) {
      throw new Error(
        `No Solidity compiler release found for version ${exactVersion}`,
      );
    }
    return releaseFileToVersion(release);
  }

  const range = semver.validRange(normalizedVersion);
  if (!range) {
    throw new Error(
      `Unsupported Solidity version format "${versionInput}". Provide a valid version or semver range.`,
    );
  }

  const matchingVersion = semver.maxSatisfying(availableVersions, range);
  if (!matchingVersion) {
    throw new Error(
      `No Solidity compiler release satisfies range ${versionInput}`,
    );
  }

  const release = releaseList.releases[matchingVersion];
  if (!release) {
    throw new Error(
      `No Solidity compiler release found for version ${matchingVersion}`,
    );
  }
  return releaseFileToVersion(release);
}

function isSolcBuildVersion(version: string): boolean {
  return /^(v)?\d+\.\d+\.\d+\+commit\.[0-9a-f]{8}$/i.test(version);
}

function releaseFileToVersion(releaseFile: string): string {
  return releaseFile.replace(/^soljson-/, '').replace(/\.js$/, '');
}

function getSolcReleaseList(): Promise<SolcReleaseList> {
  if (!solcReleaseListPromise) {
    solcReleaseListPromise = fetchJson<SolcReleaseList>(SOLC_RELEASE_LIST_URL);
  }
  return solcReleaseListPromise;
}

function fetchJson<T>(url: string): Promise<T> {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          reject(
            new Error(`Failed to fetch ${url}: status ${res.statusCode}`),
          );
          res.resume();
          return;
        }

        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data) as T);
          } catch (error) {
            reject(error);
          }
        });
      })
      .on('error', reject);
  });
}
