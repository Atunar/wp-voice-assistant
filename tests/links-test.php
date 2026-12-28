<?php
/**
 * Link-button settings test. Runs on plain PHP (no WordPress): the few WP functions the
 * plugin uses at load/settings time are stubbed below.
 *
 *   php tests/links-test.php                      # tests the plugin in this repo
 *   php tests/links-test.php path/to/voice-assistant.php
 *
 * Prints one line per check and exits 0 when everything passes.
 */

define( 'ABSPATH', __DIR__ );

$GLOBALS['atv_test_options'] = array();
$GLOBALS['atv_test_filters'] = array();

function add_action() {}
function register_activation_hook() {}
function plugin_dir_url() { return 'https://example.com/wp-content/plugins/voice-assistant/'; }
function get_bloginfo() { return 'Example Studio'; }
function get_option( $k, $d = false ) { return array_key_exists( $k, $GLOBALS['atv_test_options'] ) ? $GLOBALS['atv_test_options'][ $k ] : ( 'admin_email' === $k ? 'owner@example.com' : $d ); }
function home_url( $p = '' ) { return 'https://example.com' . $p; }
function wp_parse_args( $a, $d = array() ) { return array_merge( $d, (array) $a ); }
function wp_unslash( $v ) { return is_string( $v ) ? stripslashes( $v ) : $v; }
function sanitize_text_field( $v ) { return trim( preg_replace( '/[\r\n\t ]+/', ' ', strip_tags( (string) $v ) ) ); }
function sanitize_textarea_field( $v ) { return trim( strip_tags( (string) $v ) ); }
function sanitize_email( $v ) { return filter_var( $v, FILTER_VALIDATE_EMAIL ) ? $v : ''; }
function add_filter( $tag, $fn ) { $GLOBALS['atv_test_filters'][ $tag ][] = $fn; }
function apply_filters( $tag, $v, ...$args ) {
	foreach ( $GLOBALS['atv_test_filters'][ $tag ] ?? array() as $fn ) {
		$v = $fn( $v, ...$args );
	}
	return $v;
}
/** Like WP: relative URLs pass, absolute ones must use an allowed protocol. */
function esc_url_raw( $url, $protocols = array( 'http', 'https', 'mailto', 'tel' ) ) {
	$url = preg_replace( '|[^a-z0-9-~+_.?#=!&;,/:%@$\|*\'()\[\]\x80-\xff]|i', '', (string) $url );
	if ( preg_match( '#^([a-z][a-z0-9+.\-]*):#i', $url, $m ) && ! in_array( strtolower( $m[1] ), $protocols, true ) ) {
		return '';
	}
	return $url;
}

require $argv[1] ?? dirname( __DIR__ ) . '/voice-assistant/voice-assistant.php';

$fails  = 0;
$checks = 0;
function check( $name, $ok, $got = null ) {
	global $fails, $checks;
	$checks++;
	if ( ! $ok ) {
		$fails++;
	}
	echo ( $ok ? 'ok   ' : 'FAIL ' ) . $name . ( $ok || null === $got ? '' : '  got: ' . json_encode( $got, JSON_UNESCAPED_SLASHES ) ) . "\n";
}
function run( $name, $fn ) {
	try {
		$fn();
	} catch ( Throwable $e ) {
		check( $name . ' (threw ' . get_class( $e ) . ': ' . $e->getMessage() . ')', false );
	}
}
function show_link_enum( $tools ) {
	foreach ( $tools[0]['functionDeclarations'] as $d ) {
		if ( 'show_link' === $d['name'] ) {
			return $d['parameters']['properties']['page']['enum'];
		}
	}
	return null; // tool not declared
}

// 1. A site upgraded from 1.3.x has no 'links' option: buttons must stay exactly as before.
run(
	'upgrade keeps old buttons',
	function () {
		$GLOBALS['atv_test_options'] = array( ATV_OPT => array( 'whatsapp_url' => 'https://wa.me/12125550199', 'api_key' => 'x' ) );
		$o     = atv_opts();
		$links = atv_links( $o );
		check(
			'upgrade: same six pages + WhatsApp as 1.3.x',
			array(
				'book_call' => array( 'Book a call', 'https://example.com/book-a-call/' ),
				'projects'  => array( 'See our work', 'https://example.com/projects/' ),
				'services'  => array( 'See all services', 'https://example.com/services/' ),
				'process'   => array( 'How a project runs', 'https://example.com/process/' ),
				'reviews'   => array( 'Read client reviews', 'https://example.com/testimonials/' ),
				'contact'   => array( 'Send a brief', 'https://example.com/contact/' ),
				'whatsapp'  => array( 'Chat on WhatsApp', 'https://wa.me/12125550199' ),
			) === $links,
			$links
		);
		check( 'upgrade: show_link offers all seven pages', array( 'book_call', 'projects', 'services', 'process', 'reviews', 'contact', 'whatsapp' ) === show_link_enum( atv_tools( $o ) ), show_link_enum( atv_tools( $o ) ) );
	}
);

// 2. Saving the settings form.
run(
	'settings save',
	function () {
		$GLOBALS['atv_test_options'] = array( ATV_OPT => array( 'api_key' => 'x' ) );
		$in  = array(
			'links' => array(
				'book_call' => array( 'label' => 'Book a 15-min call', 'url' => ' https://calendly.com/example/intro ' ),
				'projects'  => array( 'label' => 'See our work', 'url' => '' ),
				'services'  => array( 'label' => 'Services', 'url' => 'our-services/' ),
				'process'   => array( 'label' => 'How we work', 'url' => 'example.org/process' ),
				'reviews'   => array( 'label' => 'Reviews', 'url' => 'javascript:alert(1)' ),
				'contact'   => array( 'label' => '  ', 'url' => '/contact-us/' ),
			),
		);
		$out = atv_sanitize( $in );
		$GLOBALS['atv_test_options'][ ATV_OPT ] = $out;
		check( 'save: full URL kept (trimmed)', 'https://calendly.com/example/intro' === $out['links']['book_call']['url'], $out['links']['book_call'] );
		check( 'save: custom label kept', 'Book a 15-min call' === $out['links']['book_call']['label'], $out['links']['book_call'] );
		check( 'save: blank URL stays blank (hidden)', '' === $out['links']['projects']['url'], $out['links']['projects'] );
		check( 'save: bare slug becomes a site path', '/our-services/' === $out['links']['services']['url'], $out['links']['services'] );
		check( 'save: bare domain gets https://', 'https://example.org/process' === $out['links']['process']['url'], $out['links']['process'] );
		check( 'save: javascript: URL rejected', '' === $out['links']['reviews']['url'], $out['links']['reviews'] );
		check( 'save: empty label falls back to default', 'Send a brief' === $out['links']['contact']['label'], $out['links']['contact'] );

		$o     = atv_opts();
		$links = atv_links( $o );
		check( 'links: hidden pages left out', ! isset( $links['projects'] ) && ! isset( $links['reviews'] ) && ! isset( $links['whatsapp'] ), array_keys( $links ) );
		check( 'links: site path made absolute', array( 'Send a brief', 'https://example.com/contact-us/' ) === ( $links['contact'] ?? null ), $links['contact'] ?? null );
		check( 'tools: show_link only offers pages that exist', array( 'book_call', 'services', 'process', 'contact' ) === show_link_enum( atv_tools( $o ) ), show_link_enum( atv_tools( $o ) ) );

		$sys = atv_setup( $o )['systemInstruction']['parts'][0]['text'];
		check( 'prompt: names the available buttons', false !== strpos( $sys, 'book_call ("Book a 15-min call")' ) && false === strpos( $sys, 'projects ("' ), substr( $sys, -300 ) );

		// A save that doesn't post the link fields (e.g. another plugin calling update) keeps them.
		$again = atv_sanitize( array( 'api_key' => '' ) );
		check( 'save without link fields keeps saved links', $out['links'] === $again['links'], $again['links'] );
	}
);

// 3. Every button hidden and no WhatsApp: the model gets no show_link tool at all.
run(
	'no links',
	function () {
		$blank = array();
		foreach ( atv_default_links() as $k => $d ) {
			$blank[ $k ] = array( 'label' => $d['label'], 'url' => '' );
		}
		$GLOBALS['atv_test_options'] = array( ATV_OPT => array( 'api_key' => 'x', 'links' => $blank ) );
		$o = atv_opts();
		check( 'no links: show_link not declared', null === show_link_enum( atv_tools( $o ) ), show_link_enum( atv_tools( $o ) ) );
		check( 'no links: other tools still declared', 2 === count( atv_tools( $o )[0]['functionDeclarations'] ) );
		check( 'no links: prompt says not to call show_link', false !== strpos( atv_setup( $o )['systemInstruction']['parts'][0]['text'], 'never call show_link' ) );
	}
);

// 4. Developers can still add or change buttons from code.
run(
	'filter',
	function () {
		add_filter(
			'atv_links',
			function ( $links ) {
				$links['contact'] = array( 'Email us', 'mailto:hello@example.com' );
				return $links;
			}
		);
		$o = atv_opts();
		check( 'filter: atv_links can add a button', array( 'Email us', 'mailto:hello@example.com' ) === ( atv_links( $o )['contact'] ?? null ) );
		check( 'filter: tool enum follows the filter', array( 'contact' ) === show_link_enum( atv_tools( $o ) ), show_link_enum( atv_tools( $o ) ) );
	}
);

echo "\n" . ( $fails ? "FAIL: $fails of $checks checks failed" : "PASS: $checks checks" ) . "\n";
exit( $fails ? 1 : 0 );
