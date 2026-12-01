const axios = require('axios');

const GRAPH_API_VERSION = process.env.GRAPH_API_VERSION || 'v21.0';
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

/**
 * Fetches the full lead data from the Meta Graph API using a leadgen_id.
 *
 * Meta's webhook only delivers a lightweight notification containing a leadgen_id.
 * We must call the Graph API separately to retrieve the actual form field values
 * (name, email, phone, etc.) submitted by the user.
 *
 * @param {string} leadgenId - The leadgen ID received from the webhook payload.
 * @returns {Promise<object>} - A flat object with the lead's field values.
 */
async function fetchLead(leadgenId) {
  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${leadgenId}`;

  const response = await axios.get(url, {
    params: {
      access_token: PAGE_ACCESS_TOKEN,
    },
  });

  const data = response.data;

  // The Graph API returns field_data as an array of { name, values[] } objects.
  // We flatten it into a simple key-value object for easier consumption.
  const fields = {};
  if (data.field_data && Array.isArray(data.field_data)) {
    data.field_data.forEach((field) => {
      // values is an array; take the first element
      fields[field.name] = field.values[0] || '';
    });
  }

  return {
    id: data.id,
    createdTime: data.created_time,
    // Normalise common field names — Lead Ad forms may use different keys
    name: fields['full_name'] || fields['name'] || '',
    email: fields['email'] || '',
    phone: fields['phone_number'] || fields['phone'] || '',
    // Keep the raw fields too so nothing is lost
    rawFields: fields,
  };
}

module.exports = { fetchLead };
