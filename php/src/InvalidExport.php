<?php

declare(strict_types=1);

namespace Kaayezi\Phone;

/**
 * Un export qui ne respecte pas le format 1. Rien n'est chargé : mieux vaut
 * ne rien répondre que répondre sur une table à moitié lue.
 */
final class InvalidExport extends \InvalidArgumentException {}
