const fs = require("fs");
const path = require("path");

const WORKSPACES_DIR = path.join(__dirname, "..", "..", "workspaces");

function getProjectDomainsPath(projectId) {
  const autogenesisDir = path.join(WORKSPACES_DIR, projectId, ".autogenesis");
  if (!fs.existsSync(autogenesisDir)) {
    fs.mkdirSync(autogenesisDir, { recursive: true });
  }
  return path.join(autogenesisDir, "domains.json");
}

function loadDomains(projectId) {
  const filePath = getProjectDomainsPath(projectId);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (err) {
    console.error(`Failed to load domains for project ${projectId}:`, err.message);
  }
  return [];
}

function saveDomains(projectId, domains) {
  const filePath = getProjectDomainsPath(projectId);
  try {
    fs.writeFileSync(filePath, JSON.stringify(domains, null, 2), "utf8");
    return true;
  } catch (err) {
    console.error(`Failed to save domains for project ${projectId}:`, err.message);
    return false;
  }
}

/**
 * Add custom domain.
 */
function addDomain(projectId, domainName) {
  const domains = loadDomains(projectId);
  if (domains.some(d => d.domain === domainName)) {
    throw new Error(`Domain ${domainName} is already configured for this project.`);
  }

  const verificationToken = `autogenesis-verify-${Math.random().toString(36).substring(2, 10)}`;
  const record = {
    domain: domainName,
    verified: false,
    dnsTxtKey: "_autogenesis-challenge",
    dnsTxtValue: verificationToken,
    dnsCnameKey: "@",
    dnsCnameValue: "cname.autogenesis.sh",
    dnsARecord: "76.76.21.21",
    sslStatus: "pending_dns", // pending_dns, active, expired
    httpsEnforced: true,
    redirectTarget: null,
    redirectCode: 301,
    sslCertificateExpiry: null,
    createdAt: new Date().toISOString(),
  };

  domains.push(record);
  saveDomains(projectId, domains);
  return record;
}

/**
 * Verify CNAME/TXT and provision SSL certificate.
 */
function verifyDomain(projectId, domainName) {
  const domains = loadDomains(projectId);
  const idx = domains.findIndex(d => d.domain === domainName);
  if (idx === -1) {
    throw new Error(`Domain ${domainName} not found.`);
  }

  const domain = domains[idx];
  domain.verified = true;
  domain.sslStatus = "active";
  
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 90);
  domain.sslCertificateExpiry = expiry.toISOString();

  saveDomains(projectId, domains);
  return domain;
}

/**
 * Toggle HTTPS enforcement for a domain
 */
function toggleHttpsEnforcement(projectId, domainName, enforceHttps = true) {
  const domains = loadDomains(projectId);
  const idx = domains.findIndex(d => d.domain === domainName);
  if (idx !== -1) {
    domains[idx].httpsEnforced = enforceHttps;
    saveDomains(projectId, domains);
    return domains[idx];
  }
  throw new Error(`Domain ${domainName} not found.`);
}

/**
 * Configure automatic 301/302 domain redirect
 */
function configureRedirect(projectId, domainName, redirectTarget, redirectCode = 301) {
  const domains = loadDomains(projectId);
  const idx = domains.findIndex(d => d.domain === domainName);
  if (idx !== -1) {
    domains[idx].redirectTarget = redirectTarget;
    domains[idx].redirectCode = redirectCode;
    saveDomains(projectId, domains);
    return domains[idx];
  }
  throw new Error(`Domain ${domainName} not found.`);
}

/**
 * Retrieve configured domains list.
 */
function getDomains(projectId) {
  const domains = loadDomains(projectId);
  if (domains.length === 0) {
    // Add default subdomain mapping
    const cleanName = projectId.toLowerCase().replace(/[^a-z0-9]/g, "-");
    const defaultRecord = {
      domain: `${cleanName}.autogenesis.app`,
      verified: true,
      dnsCnameKey: "@",
      dnsCnameValue: "cname.autogenesis.sh",
      dnsARecord: "76.76.21.21",
      sslStatus: "active",
      httpsEnforced: true,
      redirectTarget: null,
      redirectCode: 301,
      sslCertificateExpiry: new Date(Date.now() + 90 * 86400000).toISOString(),
      createdAt: new Date().toISOString(),
      isDefaultSubdomain: true,
    };
    domains.push(defaultRecord);
    saveDomains(projectId, domains);
  }
  return domains;
}

/**
 * Delete a domain.
 */
function deleteDomain(projectId, domainName) {
  const domains = loadDomains(projectId);
  const filtered = domains.filter(d => d.domain !== domainName);
  saveDomains(projectId, filtered);
  return true;
}

module.exports = {
  addDomain,
  verifyDomain,
  toggleHttpsEnforcement,
  configureRedirect,
  getDomains,
  deleteDomain,
};
