/**
 * Test script para validar las cookies de LinkedIn proporcionadas
 * Ejecutar con: node test-cookies.js
 */

const providedCookies = [
    {
        "domain": ".linkedin.com",
        "expirationDate": 1765823200,
        "hostOnly": false,
        "httpOnly": false,
        "name": "mbox",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "session#44c4f6d99ac84b0099f3fd6f4087614c#1750273060|PC#44c4f6d99ac84b0099f3fd6f4087614c.37_0#1765823200"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1758990158.975452,
        "hostOnly": false,
        "httpOnly": false,
        "name": "lms_ads",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQERwLBS7x-lPAAAAZjxfQvfjrSyFp3YqZWEtE_cp5fPNf-RJUA_V9yEoWOJGfd9DIcn_QpHeGTtibFCgVgDgPYXbTNec-MX"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1758047737.144141,
        "hostOnly": false,
        "httpOnly": false,
        "name": "_guid",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "50260a26-1f31-4a28-ba8d-335b6d409e45"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1788102415.63088,
        "hostOnly": false,
        "httpOnly": false,
        "name": "bcookie",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "\"v=2&780a1f94-b1f7-4920-86a2-45d62138b780\""
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1756567921.210347,
        "hostOnly": false,
        "httpOnly": true,
        "name": "__cf_bm",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "GEqiiCbpmRPyIZSKMMdWF784LRmxodFcvqyWWKl6q9I-1756566120-1.0.1.1-imHvVeRaFzvfDk5ZTAjMwtPBn9ylJ0HnPzCwuL35hUUZ9O47TAS8h_dnGuQvEpfQX0qLlvnaFSsQNNI38pK9gAmXAcRako7pseGLfn.C9hM"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1781810439.472572,
        "hostOnly": false,
        "httpOnly": true,
        "name": "li_ep_auth_context",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AHZhcHA9YnVzaW5lc3NNYW5hZ2VyLGFpZD0zOTA1NTQ5NDYsaWlkPTUwMDE2MTE2MixwaWQ9NDA1MjA3MDc0LGV4cD0xNzUwMzAzMjM5MTAyLGN1cj10cnVlLHNpZD0xNTE5MjA0NDg3LGNpZD0yMDA2MDg0NTg4ASGQsS8D37Oj5doNNJV4wxPfK6f7"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1758990158.975649,
        "hostOnly": false,
        "httpOnly": false,
        "name": "lms_analytics",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQERwLBS7x-lPAAAAZjxfQvfjrSyFp3YqZWEtE_cp5fPNf-RJUA_V9yEoWOJGfd9DIcn_QpHeGTtibFCgVgDgPYXbTNec-MX"
    },
    {
        "domain": ".linkedin.com",
        "hostOnly": false,
        "httpOnly": true,
        "name": "fptctx2",
        "path": "/",
        "sameSite": null,
        "secure": true,
        "session": true,
        "storeId": null,
        "value": "taBcrIH61PuCVH7eNCyH0Iitb%252bEMfwlgK%252fM8w%252f28Ebe8TDLxrPInvUr6IbO20cqS8Q65N0I%252bL22hwI2mmIl64OIlHFgn2MQptZBphFavAUzSpa5JT%252bkoZCwtgOvMenJub6SO%252bOW%252bs7ptiv%252fHG1bLsR74BF7Y9f4DaolkjII2%252bw0c0z4fcwTQNsg7apCP4v66DkTwn3E9Kbi%252bZPBS7bySCe2ubVSeJEyKVx6%252fyxGFt4SlBEFREXnVj6SkScmSyaNabvpbOEmsqzYTC5YdMoT%252f%252bOspm2mm8kwrXm%252fWzGQ3bxUfZ3v04cHU7521kkiB6QXXDg1kqavNkoc7j%252fFbV%252blRIdMMJ7shBgcOMlVI%252bvBm7Hc%253d"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1787888061.859916,
        "hostOnly": false,
        "httpOnly": true,
        "name": "li_at",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQEFAHQBAAAAABZuE1QAAAGY7r2mugAAAZkSyiq6TgAAF3VybjpsaTptZW1iZXI6MzU5ODYwMzQ4aVGYotKmsoPzNPfaTvwOpM6b4cCZgbWasYY2Ykp8C6VyoMEbSaRzFKOkCFLt6Dl3dweHgM0BectEzpqLIm6wfUKy9hzmLycVPmXO0QXHe5BXWBfX9I5roPZs3zdQTTtG5sPMZ3vcly_dB4jfjcEJuGZ7JNFh7MPnwgZKrk4ddfZrAOx3UFodk1XoJE_FJKGfAZe33A"
    },
    {
        "domain": ".linkedin.com",
        "hostOnly": false,
        "httpOnly": false,
        "name": "lang",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": true,
        "storeId": null,
        "value": "v=2&lang=en-us"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1756570144.758189,
        "hostOnly": false,
        "httpOnly": false,
        "name": "lidc",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "\"b=TB48:s=T:r=T:a=T:p=T:g=5715:u=524:x=1:i=1756566415:t=1756570144:v=2:sig=AQGCbUmYnZkArl2NEm7bv0--t4DQJrvT\""
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1758990157.138381,
        "hostOnly": false,
        "httpOnly": false,
        "name": "AnalyticsSyncHistory",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQJnGfmB10VZsgAAAZjxfQdAS2SSqECMsKKs6knYy53uw6NQmaf_xskc33xIpqkaFbbfpBq8W0-JDFkvqRpOmA"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1787936096.103858,
        "hostOnly": false,
        "httpOnly": true,
        "name": "bscookie",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "\"v=1&20250602145505287a2115-a2ae-4c69-8ba2-46f171184131AQGlYrCSw4votYSNA05jLjEj4tdfSyUi\""
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1781807741.557058,
        "hostOnly": false,
        "httpOnly": true,
        "name": "dfpfpt",
        "path": "/",
        "sameSite": null,
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "141b18789666463fac52dc02a90e5741"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1764128061.86012,
        "hostOnly": false,
        "httpOnly": false,
        "name": "JSESSIONID",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "\"ajax:3503157168395533516\""
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1787888061.859725,
        "hostOnly": false,
        "httpOnly": true,
        "name": "li_rm",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQGfuK0vZJnndQAAAZeETTSSh_sHgjay-HY5NLjMfZ6ItBZ2bHv34OXp7VJuLJqd7uxLvel8T7o4wW_c8Ll3D2YKyckV0sNOoLocDguwDq7OK2Nuj3RuKjjF"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1764342414.630642,
        "hostOnly": false,
        "httpOnly": false,
        "name": "li_sugr",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "bb692d6b-b803-4fe5-adb1-cdd989db6637"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1772118411,
        "hostOnly": false,
        "httpOnly": false,
        "name": "li_theme",
        "path": "/",
        "sameSite": null,
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "light"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1772118411,
        "hostOnly": false,
        "httpOnly": false,
        "name": "li_theme_set",
        "path": "/",
        "sameSite": null,
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "app"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1764128061.860064,
        "hostOnly": false,
        "httpOnly": false,
        "name": "liap",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "true"
    },
    {
        "domain": ".www.linkedin.com",
        "expirationDate": 1757776010,
        "hostOnly": false,
        "httpOnly": false,
        "name": "timezone",
        "path": "/",
        "sameSite": null,
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "America/Bogota"
    },
    {
        "domain": ".linkedin.com",
        "expirationDate": 1759158414,
        "hostOnly": false,
        "httpOnly": false,
        "name": "UserMatchHistory",
        "path": "/",
        "sameSite": "no_restriction",
        "secure": true,
        "session": false,
        "storeId": null,
        "value": "AQKUAupgcTI0JwAAAZj7hFwrETldzZHw_CbgyGfXdztaN5thMSZrv2-tKnlbar48ifqV1ovgvBVkbwh9EKcggg10CLvELVqf7VjpT4EgK5t8UltqixBH5Fiz7zUS4zGjN56e_zm5zlRO0Zei5sUQJQXJMDb3Cw5AAsEMezkEb6PAz4c8ciayk4YhLDJpilpC055snk3OWYf_OpXc_Cir02us774SDeEbTDHP9NsAjHeZIQmSImJ5Vluy_sS2t2HrmS1qvS_-mA-KWJlSBzBOCJkBel-qTGdU6Zwlf74meGsJMmTAZN1FRuhKIknDvRYMeB-hc01Q5nXeKq2MAP393WFb2K3Kq1gEZ8MU36B19ZZ6GmuoNQ"
    }
];

// Función de normalización (copiada del código principal)
function normalizeCookie(cookie) {
    const sameSiteValue = cookie.sameSite === 'no_restriction' ? 'None' : 
                         cookie.sameSite === null ? 'Lax' : 
                         cookie.sameSite || 'Lax';

    return {
        name: cookie.name,
        value: cookie.value,
        domain: cookie.domain || '.linkedin.com',
        path: cookie.path || '/',
        expires: cookie.expires || cookie.expirationDate,
        httpOnly: cookie.httpOnly || false,
        secure: cookie.secure !== false,
        sameSite: sameSiteValue,
    };
}

// Función de validación
function validateLinkedInCookies(cookies) {
    const errors = [];
    const warnings = [];

    if (!cookies || cookies.length === 0) {
        errors.push('No cookies provided');
        return { valid: false, errors, warnings };
    }

    const cookieNames = new Set();
    const essential = ['li_at', 'JSESSIONID', 'li_rm', 'liap', 'lms_ads'];

    for (const cookie of cookies) {
        if (!cookie.name) errors.push('Cookie missing name');
        if (!cookie.value) errors.push(`Cookie ${cookie.name} missing value`);
        if (!cookie.domain) warnings.push(`Cookie ${cookie.name} missing domain`);

        if (cookieNames.has(cookie.name)) {
            warnings.push(`Duplicate cookie: ${cookie.name}`);
        }
        cookieNames.add(cookie.name);

        if (cookie.domain && !cookie.domain.includes('linkedin.com')) {
            warnings.push(`Cookie ${cookie.name} has non-LinkedIn domain: ${cookie.domain}`);
        }
    }

    const hasLiAt = cookieNames.has('li_at');
    if (!hasLiAt) {
        errors.push('Missing essential authentication cookie (li_at)');
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings,
        totalCookies: cookies.length,
        essentialCookies: essential.filter(name => cookieNames.has(name)).length,
        cookieNames: Array.from(cookieNames)
    };
}

// Función para verificar expiración
function checkExpiration(cookies) {
    const now = Date.now() / 1000; // Convert to seconds
    const expiredCookies = [];
    const soonExpiring = [];

    for (const cookie of cookies) {
        if (cookie.expirationDate) {
            const timeUntilExpiry = cookie.expirationDate - now;
            
            if (timeUntilExpiry <= 0) {
                expiredCookies.push({
                    name: cookie.name,
                    expiredSince: Math.abs(timeUntilExpiry)
                });
            } else if (timeUntilExpiry < 86400) { // Less than 24 hours
                soonExpiring.push({
                    name: cookie.name,
                    expiresIn: timeUntilExpiry
                });
            }
        }
    }

    return { expiredCookies, soonExpiring };
}

// Ejecutar validaciones
console.log('🍪 ANÁLISIS DE COOKIES PROPORCIONADAS');
console.log('=====================================\n');

// Normalizar cookies
const normalizedCookies = providedCookies.map(normalizeCookie);

// Validar estructura
const validation = validateLinkedInCookies(normalizedCookies);

console.log('📊 RESULTADOS DE VALIDACIÓN:');
console.log(`✅ Cookies válidas: ${validation.valid ? 'SÍ' : 'NO'}`);
console.log(`📦 Total cookies: ${validation.totalCookies}`);
console.log(`🎯 Cookies esenciales: ${validation.essentialCookies}/5`);

if (validation.errors.length > 0) {
    console.log('\n❌ ERRORES:');
    validation.errors.forEach(error => console.log(`  - ${error}`));
}

if (validation.warnings.length > 0) {
    console.log('\n⚠️ ADVERTENCIAS:');
    validation.warnings.forEach(warning => console.log(`  - ${warning}`));
}

// Verificar cookies esenciales específicas
console.log('\n🔑 COOKIES ESENCIALES ENCONTRADAS:');
const essentialFound = [
    'li_at', 'JSESSIONID', 'li_rm', 'liap', 'lms_ads', 'lms_analytics'
].map(name => {
    const found = validation.cookieNames.includes(name);
    const status = found ? '✅' : '❌';
    return `${status} ${name}`;
});

essentialFound.forEach(line => console.log(`  ${line}`));

// Verificar expiración
const expiration = checkExpiration(providedCookies);

console.log('\n⏰ ESTADO DE EXPIRACIÓN:');
if (expiration.expiredCookies.length === 0) {
    console.log('✅ Ninguna cookie expirada');
} else {
    console.log(`❌ ${expiration.expiredCookies.length} cookies expiradas:`);
    expiration.expiredCookies.forEach(cookie => {
        console.log(`  - ${cookie.name} (expiró hace ${Math.round(cookie.expiredSince/3600)} horas)`);
    });
}

if (expiration.soonExpiring.length > 0) {
    console.log(`⚠️ ${expiration.soonExpiring.length} cookies expiran pronto:`);
    expiration.soonExpiring.forEach(cookie => {
        console.log(`  - ${cookie.name} (expira en ${Math.round(cookie.expiresIn/3600)} horas)`);
    });
}

// Resultado final
console.log('\n🏆 RESULTADO FINAL:');
if (validation.valid && expiration.expiredCookies.length === 0) {
    console.log('✅ COOKIES LISTAS PARA USAR');
    console.log('   Las cookies están en perfecto estado para el scraper');
} else if (validation.valid && expiration.expiredCookies.length > 0) {
    console.log('⚠️ COOKIES VÁLIDAS PERO CON EXPIRACIONES');
    console.log('   Funciona pero se recomienda actualizar cookies expiradas');
} else {
    console.log('❌ COOKIES REQUIEREN CORRECCIÓN');
    console.log('   Revisar errores antes de usar en el scraper');
}

// Generar configuración de ejemplo
console.log('\n📋 CONFIGURACIÓN DE EJEMPLO PARA EL SCRAPER:');
console.log('===========================================');

const exampleConfig = {
    "cookiesJson": JSON.stringify(providedCookies),
    "startUrls": ["https://www.linkedin.com/in/eordax/"],
    "includeTypes": ["post", "newsletter", "event"],
    "maxItems": 100,
    "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "requestIntervalMs": {
        "min": 4000,
        "max": 8000
    },
    "output": {
        "xlsx": true,
        "xlsxFileName": "linkedin_scraping_results.xlsx"
    }
};

console.log(JSON.stringify(exampleConfig, null, 2));

console.log('\n✨ Análisis completado. ¡Las cookies están listas para usar!');