/* profile.js part 1 of 8 */
/* Loqma - customer account page */

(function () {
  'use strict';

  var token = localStorage.getItem('loqma_token');
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  var el = function (id) { return document.getElementById(id); };

  function unwrap(res) {
    if (res == null) return null;
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.content)) return res.content;
    if (res.data) return res.data;
    return res;
  }

  function listOf(res) {
    var value = unwrap(res);
    return Array.isArray(value) ? value : [];
  }

  function text(value, fallback) {
    if (value === null || value === undefined || value === '') return fallback || '';
    return String(value);
  }

  function initials(name) {
    var parts = text(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '--';
    if (parts.length === 1) return parts[0].slice(0, 2);
    return parts[0].charAt(0) + parts[parts.length - 1].charAt(0);
  }

  function setMessage(node, message, kind) {
    if (!node) return;
    node.textContent = message || '';
    node.classList.remove('is-error', 'is-success');
    if (kind === 'error') node.classList.add('is-error');
    if (kind === 'success') node.classList.add('is-success');
  }

  /* ---------------- account identity ---------------- */

  function renderIdentity(me) {
    var name = text(me && (me.fullName || me.name || me.username), 'Loqma customer');
    /* profile.js part 2 of 8 */
    var email = text(me && me.email, '');
    var role = text(me && me.role, 'CUSTOMER');
    var phone = text(me && (me.phone || me.phoneNumber), '');

    el('account-avatar').textContent = initials(name);
    el('account-badge').textContent = role.replace(/_/g, ' ').toLowerCase();
    el('account-meta').textContent = email ? email : 'Signed in';
el('account-title').textContent = name;

    var nameField = el('full-name');
    if (nameField) {
      nameField.value = me && me.fullName ? me.fullName : name;
    }

    var emailField = el('email-address');
    if (emailField) emailField.value = email;

    var phoneField = el('phone-number');
    if (phoneField) {
      var local = phone.replace(/^\+?20/, '').replace(/\D/g, '');
      phoneField.value = local;
    }
    if (me && (me.fullName || me.name)) {
      var storedName = me.fullName || me.name;
      localStorage.setItem('loqma_name', storedName);
      var headerName = document.getElementById('header-user-name');
      if (headerName) headerName.textContent = storedName;
    }
  }

  function loadIdentity() {
    return api.get('/api/auth/me')
      .then(renderIdentity)
      .catch(function (error) {
        el('account-meta').textContent = 'Could not load your details.';
        setMessage(el('profile-message'), error && error.message ? error.message : 'Could not load your details.', 'error');
      });
  }

  /* ---------------- rewards ---------------- */

  function loadRewards() {
    return api.get('/api/customer/rewards')
      .then(function (res) {
        var data = unwrap(res) || {};
        var points = data.points !== undefined ? data.points : data.totalPoints;
        el('stat-points').textContent = points === undefined || points === null ? '0' : String(points);
        el('badge-points').textContent = (points === undefined || points === null ? 0 : points) + ' pts';
      })
      .catch(function () {
        el('stat-points').textContent = '0';
        el('badge-points').textContent = '0 pts';
      });
  }
  /* profile.js part 3 of 8 */

  /* ---------------- addresses ---------------- */

  function addressLabel(item) {
    return text(item.label || item.title || item.name, 'Address');
  }

  function addressLine(item) {
    var bits = [
      item.street || item.addressLine || item.line1 || item.address,
      item.building || item.buildingNumber,
      item.area || item.district || item.neighborhood,
      item.city
    ].filter(Boolean);
    return bits.join(', ');
  }

  function isDefault(item) {
    return item.isDefault === true || item.default === true || item.is_default === true;
  }

  function renderAddresses(items) {
    var container = el('address-list');
    var empty = el('address-empty');
    container.innerHTML = '';

    el('badge-addresses').textContent = String(items.length);

    if (!items.length) {
      empty.hidden = false;
      return;
    }

    empty.hidden = true;

    items.forEach(function (item) {
      var col = document.createElement('div');
      col.className = 'col-12 col-md-6';

      var card = document.createElement('div');
      card.className = 'account-card account-card-quiet';
      card.style.padding = '16px';

      var head = document.createElement('div');
      head.className = 'd-flex justify-content-between align-items-start gap-2 mb-2';

      var title = document.createElement('p');
      title.className = 'account-card-title';
      title.style.fontSize = '14px';
      title.textContent = addressLabel(item);
      head.appendChild(title);
      /* profile.js part 4 of 8 */

      if (isDefault(item)) {
        var badge = document.createElement('span');
        badge.className = 'account-badge';
        badge.textContent = 'Default';
        head.appendChild(badge);
      }

      card.appendChild(head);

      var line = document.createElement('p');
      line.className = 'account-card-quiet mb-3';
      line.textContent = addressLine(item) || 'No street details saved.';
      card.appendChild(line);

      var actions = document.createElement('div');
      actions.className = 'd-flex flex-wrap gap-2';

      if (!isDefault(item)) {
        var makeDefault = document.createElement('button');
        makeDefault.type = 'button';
        makeDefault.className = 'btn account-btn-ghost';
        makeDefault.textContent = 'Set as default';
        makeDefault.addEventListener('click', function () {
          setDefaultAddress(item, makeDefault);
        });
        actions.appendChild(makeDefault);
      }

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn account-btn-ghost';
      remove.textContent = 'Delete';
      remove.addEventListener('click', function () {
        deleteAddress(item, remove);
      });
      actions.appendChild(remove);

      card.appendChild(actions);
      col.appendChild(card);
      container.appendChild(col);
    });
  }

  function addressId(item) {
    return item.id || item.addressId;
  }

  function loadAddresses() {
    return api.get('/api/customer/addresses')
      .then(function (res) { renderAddresses(listOf(res)); })
      /* profile.js part 5 of 8 */
      .catch(function (error) {
        el('address-empty').hidden = false;
        el('address-empty').textContent = error && error.message
          ? error.message
          : 'Could not load your addresses.';
      });
  }

  function setDefaultAddress(item, button) {
    button.disabled = true;
    button.textContent = 'Saving...';
    api.put('/api/customer/addresses/' + addressId(item) + '/default', {})
      .then(loadAddresses)
      .catch(function (error) {
        button.disabled = false;
        button.textContent = 'Set as default';
        alert(error && error.message ? error.message : 'Could not set that address as default.');
      });
  }

  function deleteAddress(item, button) {
    if (!window.confirm('Delete ' + addressLabel(item) + '?')) return;
    button.disabled = true;
    button.textContent = 'Deleting...';
    api.delete('/api/customer/addresses/' + addressId(item))
      .then(loadAddresses)
      .catch(function (error) {
        button.disabled = false;
        button.textContent = 'Delete';
        alert(error && error.message ? error.message : 'Could not delete that address.');
      });
  }

  /* ---------------- add address form ---------------- */

  var addForm = null;


  

function loadFavorites() {
    var notice = el('favorites-notice');
    var list = el('favorites-list');

    api.get('/api/customer/favorites')
      .then(function (res) {
        var restaurants = listOf(res);
        el('badge-favorites').textContent = String(restaurants.length);

        if (!restaurants.length) {
          if (notice) {
            notice.hidden = false;
            notice.textContent = 'No favourites yet. Tap the heart on a restaurant to save it here.';
          }
          return;
        }

        if (notice) {
          notice.textContent = '';
          notice.hidden = true;
        }
        list.innerHTML = '';

        restaurants.forEach(function (restaurant) {
          var col = document.createElement('div');
          col.className = 'col-12 col-md-6';

          var card = document.createElement('div');
          card.className = 'favorite-card';

          var image = document.createElement('div');
          image.className = 'favorite-card-image';
          var src = text(restaurant.coverImage || restaurant.logo, '');
          if (src) {
            var img = document.createElement('img');
            img.src = src;
            img.alt = '';
            image.appendChild(img);
          } else {
            var icon = document.createElement('span');
            icon.className = 'material-symbols-outlined';
            icon.textContent = 'restaurant';
            image.appendChild(icon);
          }
          card.appendChild(image);

          var body = document.createElement('div');
          body.className = 'favorite-card-body';

          var name = document.createElement('h3');
          name.className = 'favorite-card-name';
          name.textContent = text(restaurant.name, 'Restaurant');
          body.appendChild(name);

          var where = document.createElement('p');
          where.className = 'favorite-card-meta';
          where.textContent = [text(restaurant.cuisine, ''), text(restaurant.branch, '')]
            .filter(Boolean)
            .join(' - ');
          body.appendChild(where);

          var facts = document.createElement('p');
          facts.className = 'favorite-card-meta';
          var bits = [];
          if (restaurant.averageRating != null) {
            bits.push(Number(restaurant.averageRating).toFixed(1) + ' rating');
          }
          if (restaurant.prepTime != null) {
            bits.push(Number(restaurant.prepTime).toFixed(0) + ' min prep');
          }
          if (restaurant.isOpen === false) {
            bits.push('Closed now');
          }
          facts.textContent = bits.join(' - ');
          body.appendChild(facts);

          card.appendChild(body);

          var remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'favorite-card-remove';
          remove.setAttribute('aria-label', 'Remove from favourites');
          remove.innerHTML = '<span class="material-symbols-outlined">favorite</span>';
          remove.addEventListener('click', function () {
            remove.disabled = true;
            api.post('/api/customer/restaurants/' + encodeURIComponent(restaurant.id) + '/favorite', {})
              .then(function () {
                col.remove();
                var left = list.querySelectorAll('.favorite-card').length;
                el('badge-favorites').textContent = String(left);
                if (!left) {
                  list.innerHTML = '';
                  if (notice) {
                    notice.hidden = false;
                    notice.textContent = 'No favourites yet. Tap the heart on a restaurant to save it here.';
                  }
                }
              })
              .catch(function () {
                remove.disabled = false;
                if (notice) {
                  notice.hidden = false;
                  notice.textContent = 'Could not remove that favourite.';
                }
              });
          });
          card.appendChild(remove);
          col.appendChild(card);
          list.appendChild(col);
        });
      })
      .catch(function () {
        if (notice) {
          notice.hidden = false;
          notice.textContent = 'Could not load your favourites.';
        }
      });
  }
  function formatWhen(value) {
    if (!value) return '';
    var when = new Date(value);
    if (isNaN(when.getTime())) return '';
    return when.toLocaleString();
  }

  function loadNotifications() {
    var list = el('notifications-list');
    var empty = el('notifications-empty');
    var readAll = el('notifications-read-all');

    api.get('/api/notifications')
      .then(function (res) {
        var items = listOf(res);
        var unread = items.filter(function (item) { return !item.isRead; }).length;
        el('badge-notifications').textContent = String(unread);

        if (readAll) {
          readAll.hidden = unread === 0;
          readAll.onclick = function () {
            readAll.disabled = true;
            api.request('PATCH', '/api/notifications/read-all')
              .then(function () { loadNotifications(); })
              .catch(function () { readAll.disabled = false; });
          };
        }

        list.innerHTML = '';

        if (!items.length) {
          if (empty) empty.hidden = false;
          return;
        }

        if (empty) empty.hidden = true;

        items.forEach(function (item) {
          var row = document.createElement('div');
          row.className = 'notification-row' + (item.isRead ? '' : ' is-unread');

          var icon = document.createElement('span');
          icon.className = 'material-symbols-outlined';
          icon.textContent = item.icon || 'notifications';
          row.appendChild(icon);

          var body = document.createElement('div');
          body.className = 'notification-body';

          var title = document.createElement('div');
          title.className = 'notification-title';
          title.textContent = text(item.title, 'Notification');
          body.appendChild(title);

          var message = document.createElement('div');
          message.className = 'notification-text';
          message.textContent = text(item.text, '');
          body.appendChild(message);

          var when = document.createElement('div');
          when.className = 'notification-when';
          when.textContent = formatWhen(item.timestamp);
          body.appendChild(when);

          row.appendChild(body);
          list.appendChild(row);
        });
      })
      .catch(function () {
        if (empty) {
          empty.hidden = false;
          empty.textContent = 'Could not load your notifications.';
        }
      });
  }
  function buildAddForm() {
    if (addForm) return addForm;

    addForm = document.createElement('form');
    addForm.className = 'account-card account-card-quiet mt-3';
    addForm.style.padding = '16px';
    addForm.noValidate = true;

    var labelField = document.createElement('div');
    labelField.className = 'mb-3';
    labelField.innerHTML =
      '<label class="form-label account-label" for="new-address-label">Label</label>' +
      '<select class="form-control account-input" id="new-address-label">' +
      '<option value="HOME">Home</option>' +
      '<option value="WORK">Work</option>' +
      '<option value="OTHER">Other</option>' +
      '</select>';
    addForm.appendChild(labelField);

    var fields = [
      { id: 'new-address-area', label: 'Area', placeholder: 'Maadi', required: true },
      { id: 'new-address-street', label: 'Street', placeholder: 'Road 9', required: true },
      { id: 'new-address-building', label: 'Building', placeholder: '12', required: false },
      { id: 'new-address-floor', label: 'Floor', placeholder: '3', required: false },
      { id: 'new-address-apartment', label: 'Apartment', placeholder: '4', required: false }
    ];

    fields.forEach(function (field) {
      var wrap = document.createElement('div');
      wrap.className = 'mb-3';

      var fieldLabel = document.createElement('label');
      fieldLabel.className = 'form-label account-label';
      fieldLabel.setAttribute('for', field.id);
      fieldLabel.textContent = field.label;
      wrap.appendChild(fieldLabel);

      var input = document.createElement('input');
      input.className = 'form-control account-input';
      input.id = field.id;
      input.type = 'text';
      input.placeholder = field.placeholder;
      if (field.required) input.required = true;
      wrap.appendChild(input);

addForm.appendChild(wrap);
    });

    var row = document.createElement('div');
    row.className = 'd-flex flex-wrap align-items-center gap-3';

    var save = document.createElement('button');
    save.type = 'submit';
    save.className = 'btn account-btn-primary';
    save.textContent = 'Save address';
    row.appendChild(save);

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn account-btn-ghost';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function () { addForm.hidden = true; });
    row.appendChild(cancel);

    var message = document.createElement('p');
    message.className = 'account-inline-message mb-0';
    message.id = 'address-message';
    row.appendChild(message);

    addForm.appendChild(row);
    addForm.hidden = true;

    addForm.addEventListener('submit', function (event) {
      event.preventDefault();
      saveAddress(save, message);
    });

    el('address-list').parentNode.insertBefore(addForm, el('address-empty'));
    return addForm;
  }

  function saveAddress(button, message) {
    var label = el('new-address-label').value;
    var area = el('new-address-area').value.trim();
    var street = el('new-address-street').value.trim();

    if (!area || !street) {
      setMessage(message, 'Area and street are required.', 'error');
      return;
    }
    if (!navigator.geolocation) {
      setMessage(message, 'This browser cannot get your location.', 'error');
      return;
    }

    button.disabled = true;
    button.textContent = 'Saving...';
    setMessage(message, 'Getting your location...');

    navigator.geolocation.getCurrentPosition(function (position) {
      var gps = position.coords.latitude.toFixed(6) + ',' + position.coords.longitude.toFixed(6);

      var payload = {
        label: label,
        area: area,
        street: street,
        building: el('new-address-building').value.trim(),
        floor: el('new-address-floor').value.trim(),
        apartment: el('new-address-apartment').value.trim(),
        gpsLocation: gps,
        isDefault: false
      };

      setMessage(message, '');

      api.post('/api/customer/addresses', payload)
        .then(function () {
          addForm.reset();
          addForm.hidden = true;
          button.disabled = false;
          button.textContent = 'Save address';
          return loadAddresses();
        })
        .catch(function (error) {
          button.disabled = false;
          button.textContent = 'Save address';
          setMessage(message, error && error.message ? error.message : 'Could not save that address.', 'error');
        });
    }, function () {
      button.disabled = false;
      button.textContent = 'Save address';
      setMessage(message, 'Location is required. Allow location access for this page and try again.', 'error');
    }, { timeout: 10000 });
  }
  /* ---------------- static sections ---------------- */

function changePassword() {
    var button = el('save-password');
    var message = el('password-message');
    var current = el('current-password').value;
    var next = el('new-password').value;
    var confirmation = el('confirm-password').value;

    if (!current) {
      setMessage(message, 'Enter your current password.', 'error');
      return;
    }

    if (next !== confirmation) {
      setMessage(message, 'The two new passwords do not match.', 'error');
      return;
    }

    if (next.length < 12 || !/[A-Z]/.test(next) || !/[0-9]/.test(next) || !/[^A-Za-z0-9]/.test(next)) {
      setMessage(message, 'Use at least 12 characters with a capital letter, a number and a symbol.', 'error');
      return;
    }

    button.disabled = true;
    button.textContent = 'Updating...';
    setMessage(message, '');

    api.put('/api/auth/password', { currentPassword: current, newPassword: next })
      .then(function () {
        el('password-form').reset();
        button.disabled = false;
        button.textContent = 'Update password';
        setMessage(message, 'Password updated.', 'success');
      })
      .catch(function (error) {
        button.disabled = false;
        button.textContent = 'Update password';
        setMessage(message, error && error.message ? error.message : 'Could not update your password.', 'error');
      });
  }


 function saveProfileChanges() {
    var button = el('save-profile');
    var message = el('profile-message');
    var name = el('full-name').value.trim();
    var digits = el('phone-number').value.replace(/\D/g, '');

    if (!name) {
      setMessage(message, 'Enter your name.', 'error');
      return;
    }

    var phone = '';
    if (digits.length === 12 && digits.indexOf('20') === 0) {
      phone = '+' + digits;
    } else if (digits.length >= 10) {
      phone = '+20' + digits.replace(/^0+/, '');
    }

    if (!phone) {
      setMessage(message, 'Enter a valid phone number.', 'error');
      return;
    }

    button.disabled = true;
    button.textContent = 'Saving...';
    setMessage(message, '');

    api.put('/api/auth/me', { name: name, phone: phone })
      .then(function (res) {
        var me = unwrap(res);
        if (me) renderIdentity(me);
        button.disabled = false;
        button.textContent = 'Save changes';
        setMessage(message, 'Saved.', 'success');
      })
      .catch(function (error) {
        button.disabled = false;
        button.textContent = 'Save changes';
        setMessage(message, error && error.message ? error.message : 'Could not save your details.', 'error');
      });
  }

  function markNotConnected() {
    var saveProfile = el('save-profile');
    if (saveProfile) saveProfile.disabled = false;

    var profileForm = el('profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', function (event) {
        event.preventDefault();
        saveProfileChanges();
      });
    }

   var passwordForm = el('password-form');
    if (passwordForm) {
      passwordForm.addEventListener('submit', function (event) {
        event.preventDefault();
        changePassword();
      });
    }

    var savePassword = el('save-password');
    if (savePassword) savePassword.disabled = false;

    setMessage(el('password-message'), '');

    
    el('badge-favorites').textContent = '0';
  }

  /* ---------------- nav ---------------- */

  function wireNav() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.account-nav-item[href^="#"]'));

    links.forEach(function (link) {
      link.addEventListener('click', function () {
        links.forEach(function (other) { other.classList.remove('is-active'); });
        link.classList.add('is-active');
      });
    });
  }

  function wireLogout() {
    var button = el('logout-btn');
    if (!button) return;
    button.addEventListener('click', function () {
      if (typeof Auth !== 'undefined' && Auth.logout) {
        Auth.logout();
        return;
      }
      localStorage.removeItem('loqma_token');
      window.location.href = 'login.html';
    });
  }

  /* ---------------- start ---------------- */

  document.addEventListener('DOMContentLoaded', function () {
    markNotConnected();
    wireNav();
    wireLogout();

    var addButton = el('add-address');
    if (addButton) {
      addButton.addEventListener('click', function () {
        var form = buildAddForm();
        form.hidden = !form.hidden;
        if (!form.hidden) el('new-address-label').focus();
      });
    }

    loadIdentity();
    loadRewards();
    loadAddresses();
    
    loadFavorites();
    loadNotifications();
  });
})();